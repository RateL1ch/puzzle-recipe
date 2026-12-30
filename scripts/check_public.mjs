import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { TextDecoder } from 'node:util'

const approvedContactHashes = new Set([
  // Add the SHA-256 of the exact approved public contact address here.
])
const contactPage = 'public/contact.html'
const decoder = new TextDecoder('utf-8', { fatal: true })
const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
const emailPattern = /[\p{L}\p{M}\p{N}.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\p{N}][\p{L}\p{M}\p{N}-]*(?:[.\u3002\uff0e\uff61]([\p{L}\p{N}][\p{L}\p{M}\p{N}-]*))+/gu
const htmlReference = /&#(?:x[0-9a-f]+|[0-9]+);?|&[a-z][a-z0-9]{0,30};?/gi
const htmlTag = /<[a-z](?:[^"'<>]|"[^"]*"|'[^']*')*>/gi
const htmlAttribute = /[^\s"'<>/=]+\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g
const c1Replacements = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'
let htmlEntities
const githubAuthor = /^(?:[\w+-]+(?:\[bot\])?@users\.noreply\.github\.com|noreply@github\.com)$/
const forbiddenPath = /(?:^|\/)(?:drive|home[-]system|[.]harness|_ai|mock|\.aws|\.ssh|\.gnupg|\.git|\.env(?:\.[^/]*)?|\.npmrc|\.netrc|\.git-credentials|\.firebaserc|(?:id_(?:rsa|ecdsa|ed25519)|credentials|secrets?|service[-_]?account)(?:\.[^/]*)?|gha-creds-[^/]*|[^/]+\.(?:pem|key|p12|pfx|ppk|kdbx))(?:\/|$)|(?:^|\/)要件[^/]*\.md$/i
const contentRules = [
  ['Windows user path', /(?:[a-z]:[\\/]+|\/+[a-z]\/+)users[\\/]+/i],
  ['private work material', /(?:\bhome[-]system\b|[.]harness\b|(?:^|[\\/\s])(?:drive|_ai)[\\/]|要件(?:定義|_画面と機能|_料理データ|_公開と運用)\.md)/i],
  ['private key format', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|PuTTY-User-Key-File-\d+:/],
  ['token format', /\b(?:gh[pousr]_[a-z0-9]{36,255}|github_pat_[a-z0-9_]{22,255}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{35}|ya29\.[\w-]{20,}|xox[baprs]-[\w-]{10,}|sk_(?:live|test)_[\w-]{16,}|sk-(?:proj-)?[\w-]{20,}|eyJ[\w-]{6,}\.[\w-]{8,}\.[\w-]{8,}|npm_[a-z0-9]{36})\b/i],
  ['secret field', /["'](?:private_key|client_secret|refresh_token|aws_secret_access_key)["']\s*[:=]\s*["'][^"'\r\n]{12,}/i],
  ['secret field', /(?:^[ \t]*(?:-[ \t]+)?|[{,][ \t]*)["']?(?:private_key|client_secret|refresh_token|aws_secret_access_key)["']?[ \t]*:[ \t]*(?![ \t]|#|\$\{)[^\s]/im],
  ['secret field', /(?:^|[ \t;])(?:private_key|client_secret|refresh_token|aws_secret_access_key)[ \t]*=[ \t]*(?![ \t]|\$(?:\w+|\{\w+\})(?=[ \t;]|$))[^\s;]/im],
]

class CheckError extends Error {}

function reject(rule, location) {
  throw new CheckError(`${rule}: ${location}`)
}

function git(...args) {
  try {
    return execFileSync('git', ['--no-replace-objects', ...args], {
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch {
    reject('Git operation failed', 'repository')
  }
}

function decodeHtmlReferences(value, attribute = false) {
  // HTML5 named references, including legacy spellings, from Python's html.entities.html5.
  htmlEntities ??= JSON.parse(readFileSync(new URL('./html_entities.json', import.meta.url), 'utf8'))
  return value.replace(htmlReference, (reference, offset) => {
    if (reference.startsWith('&#')) {
      const hex = reference[2].toLowerCase() === 'x'
      const code = Number.parseInt(reference.slice(hex ? 3 : 2), hex ? 16 : 10)
      if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd'
      if (code >= 0x80 && code <= 0x9f) return c1Replacements[code - 0x80]
      return String.fromCodePoint(code)
    }
    // HTML uses the longest matching name, including legacy names without a semicolon.
    const name = reference.slice(1)
    for (let end = name.length; end > 0; end--) {
      const entity = name.slice(0, end)
      if (!Object.hasOwn(htmlEntities, entity)) continue
      const next = value[offset + end + 1] ?? ''
      if (attribute && !entity.endsWith(';') && /[a-z0-9=]/i.test(next)) return reference
      return htmlEntities[entity] + name.slice(end)
    }
    return reference
  })
}

function* htmlEmailText(value) {
  let end = 0
  for (const tag of value.matchAll(htmlTag)) {
    yield decodeHtmlReferences(value.slice(end, tag.index))
    yield decodeHtmlReferences(tag[0].replace(htmlAttribute, assignment => assignment.slice(0, assignment.indexOf('='))))
    for (const [, doubleQuoted, singleQuoted, unquoted] of tag[0].matchAll(htmlAttribute)) {
      yield decodeHtmlReferences(doubleQuoted ?? singleQuoted ?? unquoted, true)
    }
    end = tag.index + tag[0].length
  }
  yield decodeHtmlReferences(value.slice(end))
}

function scanText(value, location, { html = false, allowContact = false } = {}) {
  for (const [rule, pattern] of contentRules) {
    if (pattern.test(value)) reject(rule, location)
  }
  for (const text of html ? htmlEmailText(value) : [value]) {
    for (const [email, lastLabel] of text.matchAll(emailPattern)) {
      if (!/\p{L}/u.test(lastLabel)) continue
      const hash = createHash('sha256').update(email).digest('hex')
      if (!allowContact || !approvedContactHashes.has(hash)) reject('email address', location)
    }
  }
}

function scanPath(path, location) {
  if (/[\\:\u0000-\u001f]/.test(path) || path.split('/').some(part => !part || /[. ]$/.test(part)) ||
      forbiddenPath.test(path)) {
    reject('forbidden path', location)
  }
  scanText(path, location)
}

function scanPng(data, location) {
  if (!data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    reject('invalid PNG signature', location)
  }
  const supportedChunks = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'pHYs', 'cHRM', 'bKGD', 'sBIT', 'tEXt'])
  let hasData = false
  for (let offset = 8; offset + 12 <= data.length;) {
    const length = data.readUInt32BE(offset)
    const type = data.toString('latin1', offset + 4, offset + 8)
    const end = offset + 12 + length
    if (end > data.length || !supportedChunks.has(type) ||
        (offset === 8 ? type !== 'IHDR' || length !== 13 : type === 'IHDR')) {
      reject('unsupported PNG structure or metadata', location)
    }
    if (type === 'IDAT') hasData = true
    if (type === 'IEND' && hasData && length === 0 && end === data.length) {
      scanText(data.toString('latin1'), location)
      return
    }
    offset = end
  }
  reject('incomplete PNG', location)
}

function scanFile(data, path, location) {
  if (/\.png$/i.test(path)) {
    scanPng(data, location)
    return
  }
  let value
  try {
    value = decoder.decode(data)
  } catch {
    reject('unreadable text or unsupported binary', location)
  }
  if (/[\u0000-\u0008\u000b\u000e-\u001f]/.test(value)) {
    reject('unsupported binary', location)
  }
  scanText(value, location, { html: /\.html?$/i.test(path), allowContact: path === contactPage })
}

function readWorktreeFile(path, location) {
  const parts = path.split('/')
  let current = '.'
  try {
    for (const [index, part] of parts.entries()) {
      current = join(current, part)
      const stat = lstatSync(current)
      if (index === parts.length - 1 ? !stat.isFile() : !stat.isDirectory()) {
        reject('unsupported worktree entry', location)
      }
    }
    return readFileSync(current)
  } catch {
    reject('unreadable worktree file', location)
  }
}

function scanEntries(entries, tree, location, scanned = new Set()) {
  let index = 0
  for (const entry of decoder.decode(entries).split('\0')) {
    if (!entry) continue
    const fileLocation = `${location}, entry ${++index}`
    const tab = entry.indexOf('\t')
    const path = entry.slice(tab + 1)
    const [mode, second, third] = entry.slice(0, tab).split(' ')
    const oid = tree ? third : second
    if (tab < 0 || !['100644', '100755'].includes(mode) || !oidPattern.test(oid ?? '') ||
        (tree ? second !== 'blob' : third !== '0')) {
      reject('unsupported or unresolved Git entry', fileLocation)
    }
    scanPath(path, fileLocation)
    const key = `${oid}\0${path}`
    if (!scanned.has(key)) {
      scanFile(git('cat-file', 'blob', oid), path, `${fileLocation}, blob ${oid}`)
      scanned.add(key)
    }
    if (!tree) scanFile(readWorktreeFile(path, fileLocation), path, `worktree, entry ${index}`)
  }
}

function scanHistory(tips) {
  if (git('rev-parse', '--is-shallow-repository').toString().trim() !== 'false') {
    reject('shallow history', 'repository')
  }
  const commits = new Set()
  const scanned = new Set()
  const pending = [...tips]
  while (pending.length) {
    const oid = pending.pop()
    if (!oidPattern.test(oid)) reject('invalid commit ID', 'history')
    if (commits.has(oid)) continue
    commits.add(oid)
    if (git('cat-file', '-t', oid).toString().trim() !== 'commit') {
      reject('expected a commit', oid)
    }
    const raw = decoder.decode(git('cat-file', 'commit', oid))
    const separator = raw.indexOf('\n\n')
    if (separator < 0) reject('invalid commit format', oid)
    const headers = raw.slice(0, separator).split('\n')
    for (const kind of ['author', 'committer']) {
      const identities = headers.filter(line => line.startsWith(`${kind} `))
      const identity = identities[0]?.match(/^[a-z]+ ([^<>]+) <([^<>]+)> \d+ [+-]\d{4}$/)
      if (identities.length !== 1 || !identity || !githubAuthor.test(identity[2])) {
        reject(`${kind} must use a GitHub noreply address`, oid)
      }
      scanText(identity[1], `${kind} name, ${oid}`)
    }
    scanText(raw.slice(separator + 2), `commit message, ${oid}`)
    scanEntries(git('ls-tree', '-rz', oid), true, `commit ${oid}`, scanned)
    for (const line of headers) {
      if (line.startsWith('parent ')) pending.push(line.slice(7))
    }
  }
}

function pushTips() {
  const lines = decoder.decode(readFileSync(0)).split(/\r?\n/)
  if (lines.at(-1) === '') lines.pop()
  const tips = []
  for (const [index, line] of lines.entries()) {
    const location = `pre-push ref ${index + 1}`
    const [local, localOid, remote, remoteOid, ...extra] = line.split(' ')
    if (extra.length || !oidPattern.test(localOid ?? '') || !oidPattern.test(remoteOid ?? '') ||
        localOid.length !== remoteOid.length || !remote?.startsWith('refs/heads/')) {
      reject('invalid or non-branch ref', location)
    }
    git('check-ref-format', remote)
    if (local === '(delete)' && /^0+$/.test(localOid)) continue
    if (!local?.startsWith('refs/heads/') || /^0+$/.test(localOid)) {
      reject('invalid or non-branch ref', location)
    }
    git('check-ref-format', local)
    tips.push(localOid)
  }
  return tips
}

// git は commit-msg フックを、エディタの後・整形の前に動かす。エディタを使ったコミットで
// テンプレートの「# で始まる行は無視される」の文が残っている場合だけ、git が捨てる部分を外す:
// 切り取り線より下と、# で始まる行。-m・-F などエディタを使わない場合（GIT_EDITOR が ':'）、
// テンプレートの文が無い・読み分けられない設定（core.commentChar など）の場合は全文を検査する。
const ignoredNotice = "# with '#' will be ignored, and an empty message aborts the commit."
const cutLine = '# ------------------------ >8 ------------------------'
const cutNote = '# Do not modify or remove the line above.'

// 行は完全一致で比べる。CRLF で保存したエディタの行末の \r だけは許す（git はこの形を切ることを確かめた）。
// 行末の空白など他の違いは許さない（git は切らないので、残る文を見逃さないため）。
function isLine(line, expected) {
  return line === expected || line === `${expected}\r`
}

// 切り取り線は、直後が git の注記で、その後に diff --git の行がある場合だけ切り取り線として扱う。
function isCutConfirmed(lines, cut) {
  return isLine(lines[cut + 1] ?? '', cutNote) && lines.slice(cut + 2).some(line => line.startsWith('diff --git'))
}

function keptCommitLines(text) {
  const lines = text.split('\n')
  if (process.env.GIT_EDITOR === ':' || !lines.some(line => line.trimEnd() === ignoredNotice)) return text
  const cut = lines.findIndex(line => isLine(line, cutLine))
  // 切り取り線が確かめられないときは、切らずに全文を検査する（断る側に倒す）。
  if (cut >= 0 && !isCutConfirmed(lines, cut)) return text
  return (cut < 0 ? lines : lines.slice(0, cut)).filter(line => !line.startsWith('#')).join('\n')
}

function scanMessage(path) {
  // Commit messages go through the same text rules as history; the file is read as strict UTF-8.
  scanText(keptCommitLines(decoder.decode(readFileSync(path))), 'commit message')
}

function scanBuild(forDeploy) {
  const sites = [
    { dir: 'dist', required: ['index.html', 'sw.js', 'registerSW.js', 'manifest.webmanifest', 'privacy.html', 'operator.html', 'contact.html', 'pages.css', 'icons/app-192.png', 'icons/app-512.png'] },
    { dir: 'dist-apex', required: ['ads.txt'] },
  ]
  for (const { dir, required } of sites) {
    const files = new Set()
    let index = 0
    function scanDirectory(relative) {
      const path = relative ? `${dir}/${relative}` : dir
      for (const name of readdirSync(path)) {
        const file = relative ? `${relative}/${name}` : name
        const location = `${dir}, entry ${++index}`
        scanPath(file, location)
        const stat = lstatSync(`${dir}/${file}`)
        if (stat.isDirectory()) {
          scanDirectory(file)
          continue
        }
        if (dir === 'dist-apex' && !required.includes(file)) reject('unexpected apex file', location)
        const data = readWorktreeFile(`${dir}/${file}`, location)
        if (!data.length) reject('empty build file', location)
        const logicalPath = dir === 'dist' && file === 'contact.html' ? contactPage : `${dir}/${file}`
        scanFile(data, logicalPath, location)
        if (forDeploy && /\.html$/i.test(file) && /__(?:APP_NAME|OPERATOR|CONTACT)__/.test(decoder.decode(data))) {
          reject('unresolved public placeholder', location)
        }
        files.add(file)
      }
    }
    if (!lstatSync(dir).isDirectory()) reject('invalid build directory', dir)
    scanDirectory('')
    for (const file of required) {
      if (!files.has(file)) reject('missing build file', `${dir}/${file}`)
    }
    if (dir === 'dist' && ![...files].some(file => /^workbox-[\w-]+\.js$/.test(file))) {
      reject('missing Workbox runtime', dir)
    }
  }
}

try {
  const args = process.argv.slice(2)
  if (args.length === 0) {
    process.chdir(decoder.decode(git('rev-parse', '--show-toplevel')).replace(/\r?\n$/, ''))
    scanEntries(git('ls-files', '--stage', '-z'), false, 'index')
  } else if (args.length === 2 && args[0] === '--history') {
    scanHistory([args[1]])
  } else if (args.length === 1 && args[0] === '--push') {
    const tips = pushTips()
    if (tips.length) scanHistory(tips)
  } else if (args.length === 2 && args[0] === '--message') {
    scanMessage(args[1])
  } else if (args.length === 1 && ['--build', '--deploy'].includes(args[0])) {
    scanBuild(args[0] === '--deploy')
  } else {
    reject('invalid arguments', 'public check')
  }
  console.log('Public check passed.')
} catch (error) {
  // OS and Git errors can include paths or matched content. Emit only our own diagnostics.
  console.error(error instanceof CheckError ? error.message : 'Public check could not read its input.')
  process.exitCode = 1
}
