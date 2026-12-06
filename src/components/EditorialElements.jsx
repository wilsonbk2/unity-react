import ButtonParticles from './ButtonParticles.jsx';
export function EditorialCTA({children,onClick,preview=false,controls,expanded,hasPopup}){
  return <div className="editorial-action">
    <button type="button" className="editorial-cta" onClick={preview?undefined:onClick}
      aria-disabled={preview||undefined} aria-describedby={preview?'chapter-preview-note':undefined}
      aria-controls={controls} aria-expanded={expanded} aria-haspopup={hasPopup} data-no-particle-burst>
      <ButtonParticles/>
      <span>{children}</span><span className="editorial-cta-arrow" aria-hidden="true">↗</span>
    </button>
    {preview&&<small id="chapter-preview-note" className="editorial-preview-note">Preview · details coming later</small>}
  </div>;
}

export function EditorialText({eyebrow,title,description,children,headingRef}){
  const label=/^(0[1-7]) \/ (.+)$/.exec(eyebrow||'');
  return <>
    <p className={`editorial-eyebrow${label?' editorial-chapter-label':''}`}>{label?<><span className="editorial-chapter-number">{label[1]}</span><span>{label[2]}</span></>:eyebrow}</p>
    <h2 className="editorial-headline" ref={headingRef} tabIndex={headingRef?-1:undefined}>{title}</h2>
    <div className="editorial-description">{Array.isArray(description)?description.map(p=><p key={p}>{p}</p>):<p>{description}</p>}</div>
    <div className="editorial-cta-reveal">{children}</div>
  </>;
}

