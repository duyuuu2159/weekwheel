/* Code-native vector marks: scale with browser zoom, no third-party fonts. */
globalThis.WheelArt = (function() {
  "use strict";
  const paths = {
    left:"M14 5L7 12L14 19", right:"M10 5L17 12L10 19", down:"M6 9L12 15L18 9",
    plus:"M12 4V20M4 12H20", close:"M5 5L19 19M5 19L19 5",
    edit:"M4 15L15 4Q17 2 19 4L20 5Q22 7 20 9L9 20L3 21ZM13 6L18 11",
    open:"M3 19V5Q3 4 5 4H10L12 7H19Q21 7 21 9V11M3 19L6 11H22L19 20H4Z",
    save:"M5 4H16L21 9V19Q21 21 19 21H5Q3 21 3 19V6Q3 4 5 4ZM7 4V10H15V4M8 21V15H16V21",
    help:"M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M9 9A3 3 0 1 1 13 12Q12 12 12 14M12 17H12.1",
    clock:"M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14",
    week:"M7 3V7M17 3V7M3 10H21M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5ZM8 15H8.2M12 15H12.2M16 15H16.2",
    sort:"M4 6H14M4 11H12M4 16H10M18 5V20L14 16M18 20L22 16",
    copy:"M9 8H19Q21 8 21 10V19Q21 21 19 21H10Q8 21 8 19V10Q8 8 9 8ZM15 5V3H4Q3 3 3 4V15H5",
    download:"M12 3V15L7 10M12 15L17 10M4 16V19Q4 21 6 21H18Q20 21 20 19V16",
    privacy:"M12 3L20 6V12Q19 18 12 21Q5 18 4 12V6ZM8 12L11 15L16 10",
    reset:"M4 11A8 8 0 1 1 5 16M4 5V11H10",
    check:"M4 12L10 18L20 7", search:"M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21",
    remove:"M3 6H21M6 6L7 21H17L18 6M9 6V3H15V6M10 10V17M14 10V17",
    alert:"M12 3L22 20H2ZM12 9V13M12 16V16.2", pin:"M5 10A7 7 0 1 1 19 10Q19 15 12 21Q5 15 5 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10"
  };
  function icon(name) {
    return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  }
  function dial(clock, index) {
    const dark = clock < 420 || clock >= 1170;
    const plate = dark ? "#44456d" : ["#f6c68b", "#9edbce", "#c5b7ea", "#ffd4cb"][index % 4];
    const hand = dark ? "#fff6dc" : "#26283f";
    const ticks = Array.from({length: 12}, (_, n) =>
      `<path transform="rotate(${n*30} 24 24)" d="M24 7V${n%3===0 ? 10 : 8}" stroke="${hand}" stroke-width="1.25" opacity=".8"/>`).join("");
    return `<svg aria-hidden="true" viewBox="0 0 48 48" class="dial">
      <circle cx="24" cy="24" r="22.5" fill="${plate}"/>${ticks}
      <g stroke="${hand}" stroke-linecap="round">
        <path transform="rotate(${clock/2} 24 24)" d="M24 24V15" stroke-width="3.1"/>
        <path transform="rotate(${clock*6} 24 24)" d="M24 24V11" stroke-width="2.2"/>
      </g>
      <circle cx="24" cy="24" r="2" fill="${hand}"/>
      <circle cx="24" cy="24" r="1.1" fill="${plate}"/>
    </svg>`;
  }
  const postcard = `<svg viewBox="0 0 202 119" fill="none">
    <g transform="rotate(-13 131 56)" stroke="#aca9db" stroke-width="1.4">
      <circle cx="130" cy="55" r="47" stroke-dasharray="3 4"/>
      <circle cx="130" cy="55" r="40" stroke-width="2.2"/>
      <circle cx="130" cy="55" r="32" fill="#393c69"/>
      <path d="M100 44Q130 56 160 44M100 66Q130 55 160 66M98 55H162M130 23V87"/>
      <ellipse cx="130" cy="55" rx="14" ry="32"/>
      <path d="M5 65Q23 50 42 65T79 65T115 65M5 73Q23 58 42 73T79 73T115 73M5 81Q23 66 42 81T79 81T115 81M5 89Q23 74 42 89T79 89T115 89"/>
    </g>
    <path d="M51 46Q61 5 104 48Q134 73 164 30" stroke="#ffe2a3" stroke-width="2.7" stroke-dasharray="3 5" stroke-linecap="round"/>
    <path d="M158 30L187 14 178 43 171 33 158 30Z" fill="#ffe2a3"/>
    <path d="M168 32L182 20 171 34 170 39Z" fill="#bf734d"/>
    <path d="M48 51L52 47 56 51 52 55Z" fill="#fff1d2"/>
  </svg>`;
  return {icon, dial, postcard};
})();
