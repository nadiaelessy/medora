import { useEffect, useRef, useState } from 'react';
import { Dialog, Cancel } from './ui.jsx';
import { closeModal } from '../lib/store.js';

/** FR-23: camera scan via the browser's BarcodeDetector; typing the code is always available. */
export function ScanDialog({ onCode }) {
  const video = useRef(); const [note, setNote] = useState('وجّهي الكاميرا نحو الباركود أو رمز QR.'); const [noCam, setNoCam] = useState(false); const [manual, setManual] = useState('');
  useEffect(() => {
    let stop = false, stream;
    (async () => {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) { setNoCam(true); setNote('المتصفح لا يدعم قراءة الباركود بالكاميرا، اكتبي الرقم يدوياً.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stop) { stream.getTracks().forEach(t => t.stop()); return; }
        video.current.srcObject = stream;
        const det = new BarcodeDetector();
        const loop = async () => {
          if (stop || !video.current) return;
          try { const r = await det.detect(video.current); if (r.length) { stop = true; closeModal(); onCode(r[0].rawValue); return; } } catch { /* frame not ready */ }
          setTimeout(loop, 250);
        };
        video.current.onloadeddata = loop;
      } catch { setNoCam(true); setNote('تعذّر فتح الكاميرا (تحقّقي من الإذن). اكتبي الرقم يدوياً.'); }
    })();
    return () => { stop = true; stream?.getTracks().forEach(t => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = () => { if (manual.trim()) { closeModal(); onCode(manual.trim()); } };
  return (
    <Dialog title="مسح الباركود" actions={[<Cancel key="c" />, <button key="g" className="btn" onClick={go}>بحث</button>]}>
      {noCam ? null : <video ref={video} autoPlay playsInline muted />}
      <p className="sub">{note}</p>
      <input value={manual} onChange={e => setManual(e.target.value)} placeholder="أو اكتبي الباركود هنا" inputMode="numeric" onKeyDown={e => e.key === 'Enter' && go()} />
    </Dialog>
  );
}
