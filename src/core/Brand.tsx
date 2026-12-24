import { lettering } from './lettering'

/** Three local glyph outlines, optical spacing and a double brushstroke under the name. */
export function Brand({className}: {className?:string}) {
  return <svg className={className} viewBox="0 0 2840 1070" fill="currentColor" aria-hidden="true" focusable="false">
    <g transform="translate(8 44) rotate(-2 1380 455) skewX(-6)" stroke="currentColor" strokeWidth="15" strokeLinejoin="round">
      <path d={lettering[0]} transform="translate(-136 790) scale(1.15 -1)"/>
      <path d={lettering[1]} transform="translate(836 796) scale(1 -1)"/>
      <path d={lettering[2]} transform="translate(1835 802) scale(1 -1)"/>
    </g>
    <path fill="#356da5" d="M265 1030Q794 898 1698 965C1739 969 1778 1004 1747 1018Q1040 969 267 1052Q232 1055 265 1030Z"/>
    <path fill="#8ed6fa" d="M225 1022Q701 926 1237 948Q807 971 191 1052Q162 1048 225 1022Z"/>
  </svg>
}
