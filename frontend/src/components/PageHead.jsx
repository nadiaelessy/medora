export const PageHead = ({ kick, title, sub, children }) => (
  <div className="phead"><div>{kick ? <span className="kick">{kick}</span> : null}<h2>{title}</h2>{sub ? <p>{sub}</p> : null}</div>{children ? <div className="pact">{children}</div> : null}</div>
);
