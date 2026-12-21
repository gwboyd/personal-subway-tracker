// An abstract route pattern for the station sign. No map or tile requests.
export default function StationArt() {
  return (
    <>
      <svg className="station-art wide-art" viewBox="0 0 334 182" fill="none" aria-hidden="true">
        <g strokeWidth="9">
          <path d="M19 400V188Q19 174 29 164L59 134Q68 125 82 125H195Q207 125 218 114L446 -114" stroke="#ffcb2e" />
          <path d="M38 400V188Q38 177 47 168L67 148Q75 140 87 140H201Q214 140 227 127L468 -114" stroke="#fa4941" />
          <path d="M55 400V180Q55 165 66 154L104 116Q114 106 114 92V-180" stroke="#337afa" />
          <path d="M90 400V195Q90 178 103 165L179 89Q188 80 188 66V-180" stroke="#337afa" />
          <path d="M137 400V158Q137 152 144 145L410 -121" stroke="#ff712f" />
          <path d="M164 400V97Q164 72 189 72H227Q240 72 249 63L429 -117" stroke="#14ac77" />
        </g>
        <g fill="#fff" stroke="#141921" strokeWidth="3.5">
          <circle cx="114" cy="33" r="6.5" />
          <circle cx="114" cy="82" r="6.5" />
          <circle cx="77" cy="143" r="6.5" />
          <circle cx="188" cy="22" r="6.5" />
          <circle cx="188" cy="72" r="10" />
          <circle cx="216" cy="73" r="6.5" />
          <circle cx="261" cy="28" r="6.5" />
          <circle cx="164" cy="125" r="10" />
          <circle cx="164" cy="166" r="6.5" />
          <circle cx="214" cy="137" r="6.5" />
          <rect x="269" y="58" width="13" height="28" rx="6.5" transform="rotate(-45 275.5 72)" />
          <circle cx="320" cy="34" r="6.5" />
        </g>
      </svg>
      <svg className="station-art narrow-art" viewBox="0 0 102 155" fill="none" aria-hidden="true">
        <g strokeWidth="7">
          <path stroke="#ffcb2e" d="M9 400V112Q9 103 17 95L48 64Q56 56 56 47V-200" />
          <path stroke="#fa4941" d="M22 400V116Q22 108 30 100L120 10" />
          <path stroke="#2678f4" d="M48 400V86Q48 79 42 73L32 63Q26 57 26 50V-200" />
          <path stroke="#12af7a" d="M77 400V74Q77 64 86 55L122 19" />
        </g>
        <g stroke="#141921" strokeWidth="3" fill="white">
          <circle cx="26" cy="25" r="5" />
          <circle cx="56" cy="45" r="5" />
          <circle cx="48" cy="82" r="8" />
          <circle cx="9" cy="133" r="5" />
          <circle cx="48" cy="121" r="5" />
          <circle cx="77" cy="104" r="5" />
          <circle cx="77" cy="146" r="5" />
        </g>
      </svg>
    </>
  )
}
