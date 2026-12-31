/** Cobre a tela com o celular em pé. O jogo continua por baixo, do mesmo jeito. */
export function VireOCelular() {
  return (
    <div className="vire">
      <svg viewBox="0 0 96 96" aria-hidden="true" fill="none" stroke="#ffc93c" strokeWidth="5">
        <rect x="8" y="34" width="80" height="44" rx="7" />
        <path d="M30 20q18-14 36 0m0 0V8m0 12H54" />
      </svg>
      <h2>Vire o celular</h2>
      <p>O jogo é feito para a tela deitada.</p>
    </div>
  )
}
