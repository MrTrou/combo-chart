import { ComboChart } from './combo-chart'
import { referenceData } from './reference-data'

function App() {
  return (
    <main className="page">
      <section className="widget">
        <header className="widget__bar" />
        <div className="widget__body">
          <div className="widget__metrics" aria-hidden="true">
            <div className="widget__metric widget__metric--head">Tdy</div>
            <div className="widget__metric widget__metric--cell">0%</div>
            <div className="widget__metric">
              <span className="widget__dollar">$</span>0
            </div>
            <div className="widget__metric widget__metric--cell">
              <span className="widget__dollar">$</span>0
            </div>
            <div className="widget__metric">0</div>
            <div className="widget__metric widget__metric--cell">0</div>
            <div className="widget__metric">&mdash;</div>
          </div>
          <ComboChart data={referenceData} />
        </div>
      </section>
    </main>
  )
}

export default App
