import { spawnSync } from 'node:child_process'
import { appendFileSync, chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// scripts/check_public.mjs の --message 経路と .githooks/commit-msg の試験。
// 本物のリポジトリには触れず、一時フォルダに作った複製で実際に git commit を動かす。
// アドレスは合成データ。

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '..')
const checker = join(here, 'check_public.mjs')
// メールアドレスの形をそのまま書くと、この試験ファイル自体が公開の検査に引っかかるので、実行時に組み立てる。
const address = ['writer', 'example.com'].join('@')
const githubNoreply = name => [name, 'users.noreply.github.com'].join('@')
const cutLine = '# ------------------------ >8 ------------------------'
const notice = 'email address'

let work = ''
let counter = 0

beforeAll(() => {
  work = mkdtempSync(join(tmpdir(), 'recipe-commit-msg-test-'))
  // エディタの代わり。テンプレート（$1）の前に EDMSG の本文を置く。
  writeFileSync(join(work, 'editor.sh'), 'cat "$EDMSG" "$1" > "$1.new" && mv -f "$1.new" "$1"\n')
  // CRLF で保存するエディタの代わり（本文とテンプレートの全行の行末を \r\n にする）。
  writeFileSync(join(work, 'editor-crlf.sh'), 'cat "$EDMSG" "$1" | sed "s/\\$/\\r/" > "$1.new" && mv -f "$1.new" "$1"\n')
})

afterAll(() => {
  rmSync(work, { recursive: true, force: true })
})

// GIT_ で始まる親の環境は持ち込まない（試験の対象のリポジトリを取り違えないため）。
// LC_ALL=C: git の注釈（テンプレートの「# with '#' will be ignored」の文）が翻訳されないように固定する。
function gitEnv(extra) {
  const env = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith('GIT_')) env[key] = value
  }
  return { ...env, LC_ALL: 'C', ...extra }
}

function git(dir, args, extra = {}) {
  return spawnSync('git', args, { cwd: dir, env: gitEnv(extra), encoding: 'utf8' })
}

function must(result) {
  if (result.status !== 0) throw new Error(`git failed: ${result.stderr}`)
  return result
}

function fresh() {
  const dir = join(work, `repo-${++counter}`)
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  mkdirSync(join(dir, '.githooks'), { recursive: true })
  copyFileSync(checker, join(dir, 'scripts', 'check_public.mjs'))
  copyFileSync(join(here, 'html_entities.json'), join(dir, 'scripts', 'html_entities.json'))
  copyFileSync(join(repoRoot, '.githooks', 'commit-msg'), join(dir, '.githooks', 'commit-msg'))
  chmodSync(join(dir, '.githooks', 'commit-msg'), 0o755)
  must(git(dir, ['init', '-q']))
  must(git(dir, ['config', 'user.name', 'tester']))
  must(git(dir, ['config', 'user.email', githubNoreply('1+tester')]))
  must(git(dir, ['config', 'core.autocrlf', 'false']))
  must(git(dir, ['config', 'core.hooksPath', '.githooks']))
  stage(dir)
  must(git(dir, ['commit', '-q', '--no-verify', '-m', 'base']))
  return dir
}

// 作業ツリーに1行足して stage する（内容は毎回違う）。
function stage(dir, text = '') {
  appendFileSync(join(dir, 'a.txt'), `line ${++counter} ${text}\n`)
  must(git(dir, ['add', 'a.txt']))
}

function head(dir) {
  return must(git(dir, ['rev-parse', 'HEAD'])).stdout.trim()
}

function lastMessage(dir) {
  return must(git(dir, ['log', '-1', '--format=%B'])).stdout
}

// エディタが書く本文を渡す。git はこのエディタを GIT_EDITOR で起動する。
function editorEnv(body) {
  const edmsg = join(work, `msg-${++counter}.txt`)
  writeFileSync(edmsg, body)
  return { GIT_EDITOR: `sh "${join(work, 'editor.sh').replaceAll('\\', '/')}"`, EDMSG: edmsg }
}

// CRLF で保存するエディタを使う環境。
function editorCrlfEnv(body) {
  const edmsg = join(work, `msg-${++counter}.txt`)
  writeFileSync(edmsg, body)
  return { GIT_EDITOR: `sh "${join(work, 'editor-crlf.sh').replaceAll('\\', '/')}"`, EDMSG: edmsg }
}

function expectBlocked(dir, before, result) {
  expect(result.status, result.stderr).not.toBe(0)
  expect(result.stderr).toContain(notice)
  expect(head(dir)).toBe(before)
}

// アドレスの形（前後に空白以外が付く @）の有無。git の差分の「@@ -1 +1,2 @@」は当たらない。
function containsAddressShape(text) {
  return /\S@\S/.test(text)
}

function expectCommitted(dir, before, result) {
  expect(result.status, result.stderr).toBe(0)
  expect(head(dir)).not.toBe(before)
  // 残ったコミットの文にアドレスの形が無いこと。
  // git が切り取り線を切らない環境では、差分（@@ の行を含む）が文に残るので、'@' の有無では見ない。
  expect(containsAddressShape(lastMessage(dir))).toBe(false)
}

describe('コミットの文のアドレス検査（commit-msg）', { timeout: 60_000 }, () => {
  describe('断る（コミットに残るアドレス）', () => {
    it('-m の文にアドレスがあれば断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-m', `fix ${address}`]))
    })

    it('-m の文の # で始まる行のアドレスは、コミットに残るので断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-m', `subject\n\n# ${address}`]))
    })

    it('-m の文にエディタのテンプレートと同じ文があっても、# の行は残るので断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      const notice = "# with '#' will be ignored, and an empty message aborts the commit."
      expectBlocked(dir, before, git(dir, ['commit', '-m', `subject\n\n${notice}\n# ${address}`]))
    })

    it('-F の文の # で始まる行のアドレスは、コミットに残るので断る', () => {
      const dir = fresh()
      stage(dir)
      const file = join(work, `f-${++counter}.txt`)
      writeFileSync(file, `subject\n# ${address}\n`)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-F', file]))
    })

    it('エディタの本文（# で始まらない行）のアドレスは断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit'], editorEnv(`subject\n\n${address}\n`)))
    })

    it('エディタの本文で、先頭に空白を置いた # の行は注釈ではないので断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit'], editorEnv(`subject\n  # ${address}\n`)))
    })

    it('-v のエディタでも、本文のアドレスは断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-v'], editorEnv(`subject\n${address}\n`)))
    })

    it('--cleanup=verbatim では # の行も残るので、アドレスを断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '--cleanup=verbatim'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('--cleanup=whitespace では # の行も残るので、アドレスを断る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '--cleanup=whitespace'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('commit.cleanup=verbatim の設定では # の行も残るので、アドレスを断る', () => {
      const dir = fresh()
      must(git(dir, ['config', 'commit.cleanup', 'verbatim']))
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('commit.cleanup=scissors では # の行も残るので、アドレスを断る', () => {
      const dir = fresh()
      must(git(dir, ['config', 'commit.cleanup', 'scissors']))
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-v'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('core.commentChar が # 以外なら、読み分けられないので # の行も断る', () => {
      const dir = fresh()
      must(git(dir, ['config', 'core.commentChar', ';']))
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('--amend（エディタ）で書いた文のアドレスは断る', () => {
      const dir = fresh()
      stage(dir)
      must(git(dir, ['commit', '-q', '-m', 'first']))
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '--amend'], editorEnv(`first\n\n${address}\n`)))
    })

    it('-v なしのエディタで、本文の切り取り線の下にあるアドレスは断る（注記が続かない切り取り線は切らない）', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit'], editorEnv(`subject\n\n${cutLine}\n${address}\n`)))
    })

    it('保存済みの文の切り取り線の下にあるアドレスは、--amend（エディタ）で断る', () => {
      const dir = fresh()
      stage(dir)
      must(git(dir, ['commit', '-q', '--no-verify', '-m', `first\n\n${cutLine}\n${address}`]))
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '--amend'], editorEnv(`first\n\n${cutLine}\n${address}\n`)))
    })

    it('-v で、行末に空白のある切り取り線の下にあるアドレスは断る（完全一致でない切り取り線は切らない）', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-v'], editorEnv(`subject\n\n${cutLine}  \n${address}\n`)))
    })

    it('CRLF で保存するエディタの -v で、差分にアドレスがあれば断る（OS や git の版で切り取りの扱いが違っても同じ）', () => {
      const dir = fresh()
      stage(dir, address)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '-v'], editorCrlfEnv('subject\n')))
    })

    it('--amend --no-edit は、既存の文にあるアドレスを断る', () => {
      const dir = fresh()
      stage(dir)
      must(git(dir, ['commit', '-q', '--no-verify', '-m', `old ${address}`]))
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['commit', '--amend', '--no-edit']))
    })

    it('merge -m の文のアドレスは断る', () => {
      const dir = fresh()
      diverge(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['merge', '--no-ff', '-m', `merge ${address}`, 'side']))
    })

    it('merge -m の文の # で始まる行のアドレスは断る', () => {
      const dir = fresh()
      diverge(dir)
      const before = head(dir)
      expectBlocked(dir, before, git(dir, ['merge', '--no-ff', '-m', `merge\n\n# ${address}`, 'side']))
    })
  })

  describe('通す（コミットに残らないもの・アドレスでないもの）', () => {
    it('エディタの # の行のアドレスは、コミットに残らないので通す', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit'], editorEnv(`subject\n# ${address}\n`)))
    })

    it('エディタの切り取り線より下（-v の差分）のアドレスは、コミットに残らないので通す', () => {
      const dir = fresh()
      stage(dir, address)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit', '-v'], editorEnv('subject\n')))
    })

    it('普通の git commit -v（本文は通常の文、差分にアドレス）は通す', () => {
      const dir = fresh()
      stage(dir, address)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit', '-v'], editorEnv('subject\n\nbody text\n# note\n')))
    })

    it('CRLF で保存するエディタの -v で、アドレスが無ければ通る', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit', '-v'], editorCrlfEnv('subject\n')))
    })

    it('--amend（エディタ）で、作者と違うときの # Author: 注釈のアドレスは通す', () => {
      const dir = fresh()
      must(git(dir, ['commit', '-q', '--no-verify', '--allow-empty', '--author', `Other <${githubNoreply('1+other')}>`, '-m', 'first']))
      stage(dir)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit', '--amend', '-a'], editorEnv('first again\n')))
    })

    it('-m の文の # の行（アドレスなし）は通す', () => {
      const dir = fresh()
      stage(dir)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['commit', '-m', 'subject\n\n# note']))
    })


    it('merge（エディタなし）の既定の文は通す', () => {
      const dir = fresh()
      diverge(dir)
      const before = head(dir)
      expectCommitted(dir, before, git(dir, ['merge', '--no-ff', 'side']))
    })
  })

  describe('--message の口（コマンドライン）', () => {
    function check(dir, body, env = {}) {
      const file = join(dir, 'msg.txt')
      writeFileSync(file, body)
      return spawnSync(process.execPath, [join(dir, 'scripts', 'check_public.mjs'), '--message', file], {
        cwd: dir,
        env: gitEnv(env),
        encoding: 'utf8',
      })
    }

    it('アドレスのある文は終了コード 1', () => {
      const dir = fresh()
      const result = check(dir, `subject ${address}\n`)
      expect(result.status).toBe(1)
      expect(result.stderr).toContain(notice)
    })

    it('アドレスのない文は終了コード 0', () => {
      const dir = fresh()
      const result = check(dir, 'subject\n\n# note\n')
      expect(result.status).toBe(0)
    })

    it('引数が正しくないときは終了コード 1', () => {
      const dir = fresh()
      const result = spawnSync(process.execPath, [join(dir, 'scripts', 'check_public.mjs'), '--nope'], { cwd: dir, encoding: 'utf8' })
      expect(result.status).toBe(1)
    })
  })
})

// 文に差分が残った形（Linux の git が切り取り線を切らない場合の文）を、-F で直接作る。
describe('文の確かめ（差分が残る文でも同じ結果）', { timeout: 60_000 }, () => {
  const diffText = 'diff --git a/a.txt b/a.txt\n@@ -1 +1,2 @@\n line\n+line 2\n'

  it('@@ の行は、アドレスの形として数えない', () => {
    expect(containsAddressShape('@@ -1 +1,2 @@\n')).toBe(false)
    expect(containsAddressShape(address)).toBe(true)
  })

  it('差分が残った文（アドレスなし）は通す', () => {
    const dir = fresh()
    stage(dir)
    const file = join(work, `f-${++counter}.txt`)
    writeFileSync(file, `subject\n\n${diffText}`)
    const before = head(dir)
    expectCommitted(dir, before, git(dir, ['commit', '-F', file]))
  })

  it('差分が残った文でも、アドレスがあれば断る', () => {
    const dir = fresh()
    stage(dir)
    const file = join(work, `f-${++counter}.txt`)
    writeFileSync(file, `subject\n\n${diffText}+${address}\n`)
    const before = head(dir)
    expectBlocked(dir, before, git(dir, ['commit', '-F', file]))
  })
})

// 分岐を作る: side と main がそれぞれ1件ずつ増えた状態にする。
function diverge(dir) {
  must(git(dir, ['checkout', '-q', '-b', 'side']))
  writeFileSync(join(dir, 'side.txt'), 'side\n')
  must(git(dir, ['add', 'side.txt']))
  must(git(dir, ['commit', '-q', '--no-verify', '-m', 'side']))
  must(git(dir, ['checkout', '-q', '-']))
  writeFileSync(join(dir, 'main.txt'), 'main\n')
  must(git(dir, ['add', 'main.txt']))
  must(git(dir, ['commit', '-q', '--no-verify', '-m', 'main']))
}
