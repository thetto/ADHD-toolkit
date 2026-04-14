// Reading Ruler — horizontal bar that follows the cursor to guide line-by-line reading

(function () {
  const ID = 'adhd-reading-ruler';
  let ruler = null;

  function createRuler(color, opacity, height) {
    const el = document.createElement('div');
    el.id = ID;

    const hex = color.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);

    Object.assign(el.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '100vw',
      height: `${height}px`,
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${opacity})`,
      pointerEvents: 'none',
      zIndex: '2147483646',
      transition: 'top 0.05s linear',
      boxShadow: '0 0 0 9999px rgba(0,0,0,0.08)',
    });

    document.body.appendChild(el);
    return el;
  }

  function onMouseMove(e) {
    if (!ruler) return;
    const halfH = parseInt(ruler.style.height) / 2;
    ruler.style.top = `${e.clientY - halfH}px`;
  }

  function enable({ color = '#ffff00', opacity = 0.3, height = 40 } = {}) {
    disable();
    ruler = createRuler(color, opacity, height);
    document.addEventListener('mousemove', onMouseMove);
  }

  function disable() {
    document.removeEventListener('mousemove', onMouseMove);
    document.getElementById(ID)?.remove();
    ruler = null;
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.readingRuler = { enable, disable };
})();
