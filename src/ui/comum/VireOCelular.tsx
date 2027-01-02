/** Cobre a tela com o celular em pé. O jogo espera por baixo, do mesmo jeito. */
export function VireOCelular() {
  return (
    <div className="vire">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <rect x="5" y="28" width="100" height="54" rx="11" fill="#060e20" stroke="#f59e0b" strokeWidth="5" />
        <path d="M14 37h40v36H14Z" fill="#2563eb" /><path d="M54 37h42v36H54Z" fill="#e11d48" /><circle cx="54" cy="55" r="9" fill="#f59e0b" />
      </svg>
      <h2>Vire o celular</h2>
      <p>O jogo é feito para a tela deitada.</p>
    </div>
  )
}
