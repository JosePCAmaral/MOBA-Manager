/** Cobre a tela com o celular em pé. O jogo continua por baixo, do mesmo jeito. */
export function VireOCelular() {
  return (
    <div className="vire">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <rect x="5" y="28" width="100" height="54" rx="11" fill="#07131c" stroke="#ffc93c" strokeWidth="5" />
        <path d="M14 37h40v36H14Z" fill="#1f7ae0" /><path d="M54 37h42v36H54Z" fill="#d93a45" /><circle cx="54" cy="55" r="9" fill="#ffc93c" />
      </svg>
      <h2>Vire o celular</h2>
      <p>O jogo é feito para a tela deitada.</p>
    </div>
  )
}
