type Props = {
  onBack: () => void
  onStarter: () => void
}

export function About({ onBack, onStarter }: Props) {
  return (
    <>
      <button type="button" className="button back" onClick={onBack}><span aria-hidden="true">←</span>一覧に戻る</button>
      <div className="page-heading">
        <h1 id="screen-title" tabIndex={-1}>システムエンジニアが考えた料理サイト</h1>
        <p className="lead"><strong>「レシピを探す」のではなく、「家にあるものを組み合わせる」。</strong></p>
      </div>
      <p className="about-intro">毎日の「何を作ろう」が面倒な人のためのサイトです。料理名から探して買い物に行くのではなく、いま手元にある食材を選ぶと、作れる料理が出ます。</p>
      <section className="detail-section about-body" aria-labelledby="about-design-title">
        <h2 id="about-design-title">設計の考え方</h2>
        <h3>1. 部品を絞って、組み合わせを増やす</h3>
        <p>よく使う定番の食材と調味料に絞り、同じ材料をいろいろな料理に使い回します。材料はパズルのピース、料理はその組み合わせです。</p>
        <h3>2. 入力は、選ぶだけ</h3>
        <p>文字を打つ必要はありません。食材をタップすれば候補が出ます。あと1つ足せば作れる料理も、足りないものの名前と一緒に表示します。</p>
        <h3>3. 迷う材料を減らす</h3>
        <p>分量は人数に合わせて自動で計算します。作り方と分量表は同じ材料データを参照していて、食い違いをテストで防いでいます。</p>
        <h3>4. 持ち物を増やさない仕組み</h3>
        <p>サーバーもデータベースも持たず、選んだ食材や保存した料理は端末の中に置きます。会員登録は要りません。一度開けば、電波がなくても使えます。</p>
        <h3>5. 小さく作って、足していく</h3>
        <p>料理はデータを追記するだけで増やせます。テストに合格したものだけが公開される流れにしています。</p>
      </section>
      <div className="about-next">
        <button type="button" className="button" onClick={onStarter}>まずそろえるを見る</button>
      </div>
    </>
  )
}
