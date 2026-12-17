import { pessoas } from "../../lib/simulacao";
export function Retrato({ i }: { i: number }) {
  const pele = ["#a95d3c", "#c27d52", "#f4b78a", "#75422e", "#e9a575"][i],
    cor = pessoas[i].cor;
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="w-full">
      <circle cx="60" cy="60" r="59" fill={cor} opacity=".16" />
      {i === 0 && (
        <g fill="#332135">
          {[25, 41, 62, 81, 94].map((x, j) => (
            <circle key={x} cx={x} cy={j === 0 || j === 4 ? 47 : 28} r="21" />
          ))}
          <rect x="12" y="40" width="95" height="51" rx="24" />
        </g>
      )}
      {i === 2 && <path d="M18 87Q5 4 61 8Q106 10 101 89Z" fill="#773730" />}
      <path d="M13 100Q31 79 60 80T107 100Q60 138 13 100" fill={cor} />
      <rect x="48" y="61" width="24" height="32" rx="11" fill={pele} />
      <path
        d="M33 49Q23 41 25 57Q26 64 35 64M87 49Q97 41 95 57Q94 64 85 64"
        fill={pele}
      />
      <rect x="32" y="18" width="56" height="64" rx="26" fill={pele} />
      <path
        d={
          i === 2
            ? "M28 52Q21 8 64 10Q99 10 90 54L68 30Q56 48 28 52"
            : "M30 51Q21 8 62 11Q98 10 90 54L79 32Q50 41 40 33Z"
        }
        fill={i === 2 ? "#773730" : i === 4 ? "#adada3" : "#281e27"}
      />
      {[48, 72].map((x) => (
        <g key={x} fill="#251f2d">
          <circle cx={x} cy="51" r="2.7" />
          <path
            d={`M${x - 5} 44q5 -3 10 0`}
            fill="none"
            stroke="#251f2d"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}
      <path
        d="M58 54l-2 5h5"
        fill="none"
        stroke="#66312e"
        opacity=".5"
        strokeWidth="2"
      />
      {(i === 1 || i === 4) && (
        <path
          d="M32 52Q44 79 60 59Q76 79 88 52Q88 84 60 85Q31 84 32 52"
          fill={i === 4 ? "#eee5d5" : "#392735"}
        />
      )}
      <path d="M51 65Q60 69 69 65Q60 77 51 65" fill="white" />
      {(i === 3 || i === 2) && (
        <g stroke="#31243b" strokeWidth="2" fill="none">
          <circle cx="48" cy="51" r="10" />
          <circle cx="72" cy="51" r="10" />
          <path d="M58 51h4" />
        </g>
      )}
      {i === 1 && (
        <>
          <path fill={cor} d="M25 40Q26 5 60 5T95 40Z" />
          <path d="M23 38Q74 26 105 38Q96 44 23 42" fill="#eaa32a" />
        </>
      )}
      {i === 4 && (
        <>
          <path d="M30 35L40 7Q65 0 82 9L92 35" fill="#e8ae4d" />
          <ellipse cx="60" cy="32" rx="54" ry="7" fill="#ffc765" />
          <path stroke={cor} strokeWidth="6" d="M33 25H88" />
        </>
      )}
      {i === 0 && (
        <g fill="#ffcc6d">
          <circle cx="30" cy="63" r="5" />
          <circle cx="90" cy="63" r="5" />
        </g>
      )}
      <path
        d="M38 84L60 102L82 84"
        stroke="white"
        opacity=".7"
        fill="none"
        strokeWidth="4"
      />
    </svg>
  );
}
