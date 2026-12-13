/** Liga/desliga acessível (checkbox com role="switch"). */
export default function Interruptor({ id, rotulo, descricao, checked, onChange }) {
    return (
        <label className="interruptor" htmlFor={id}>
            <input
                id={id}
                type="checkbox"
                role="switch"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span className="interruptor__trilho" aria-hidden="true" />
            <span className="interruptor__texto">
                <strong>{rotulo}</strong>
                {descricao && <small>{descricao}</small>}
            </span>
        </label>
    );
}
