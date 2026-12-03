/* Print finishing for AI drawings: wraps an SVG's content in a per-style filter (grain, sticker edge, off-register ink).
   Shared by the page (window.finishSvg) and the tile build script (module.exports). */
(function (root) {
  var FX = {
    grain: '<filter id="fx" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -12 9.2" result="m"/>' +
      '<feComposite in="SourceGraphic" in2="m" operator="in"/></filter>',
    riso: '<filter id="fx" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">' +
      '<feOffset in="SourceAlpha" dx="7" dy="5" result="o"/><feFlood flood-color="#FF5FA8" flood-opacity=".75"/><feComposite in2="o" operator="in" result="pink"/>' +
      '<feMerge result="ink"><feMergeNode in="pink"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '<feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="9" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -12 9.4" result="m"/>' +
      '<feComposite in="ink" in2="m" operator="in"/></filter>',
    sticker: '<filter id="fx" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feComponentTransfer result="d"><feFuncA type="linear" slope="24" intercept="-0.6"/></feComponentTransfer>' +   /* blur + threshold: the same white edge as a dilate, but fast at print size */
      '<feOffset in="d" dx="6" dy="8" result="ds"/><feFlood flood-color="#171717" flood-opacity=".22"/><feComposite in2="ds" operator="in" result="sh"/>' +
      '<feFlood flood-color="#ffffff"/><feComposite in2="d" operator="in" result="edge"/>' +
      '<feMerge><feMergeNode in="sh"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
  };
  var BY_STYLE = { riso: 'riso', stencil: 'grain', sticker: 'sticker' };
  function finishSvg(svgText, style) {
    var fx = FX[BY_STYLE[style]]; if (!fx) return svgText;
    var open = svgText.match(/<svg\b[^>]*>/i); if (!open) return svgText;
    var start = open.index + open[0].length, end = svgText.lastIndexOf('</svg>');
    return svgText.slice(0, start) + '<defs>' + fx + '</defs><g filter="url(#fx)">' + svgText.slice(start, end) + '</g></svg>';
  }
  root.finishSvg = finishSvg;
  if (typeof module !== 'undefined') module.exports = finishSvg;
})(typeof window !== 'undefined' ? window : globalThis);
