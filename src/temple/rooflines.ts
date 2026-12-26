// Registered to the 480 × 270 reference frame. Separate paths leave gaps at trees and other occlusions.
const rooflines: Record<string, string> = {
  gate: `M13 57 Q36 70 91 70 Q241 74 393 70 Q445 69 469 57
    M17 45 Q53 54 84 54 Q103 53 112 39 Q241 40 373 39 Q381 54 401 54 Q432 54 464 45`,
  'dizang-yard': `M39 64 Q63 90 119 89 Q239 91 361 89 Q418 90 442 63
    M44 61 Q66 79 106 78 Q125 78 134 61 H345 Q354 79 375 78 Q417 78 439 61`,
  'guanyin-yard': `M104 32 Q124 57 164 57 H319 Q361 57 378 32
    M104 29 Q122 44 157 39 L171 20 H308 L322 39 Q357 44 378 29
    M123 111 Q241 115 357 111`,
  'library-yard': `M64 56 Q84 67 136 67 Q240 69 345 67 Q397 67 416 55
    M65 49 Q87 61 121 60 Q132 58 137 46 H343 Q348 59 360 60 Q393 61 415 49
    M51 143 Q66 152 103 152 H378 Q414 152 430 143 M85 133 H395`,
  'mahavira-yard': `M45 50 Q70 59 116 59 Q240 61 366 59 Q412 59 438 49
    M47 41 Q77 48 119 46 Q131 43 138 28 H343 Q348 44 366 46 Q407 47 435 41
    M15 103 Q48 112 124 112 Q241 114 367 112 Q434 112 473 103
    M55 96 Q76 95 95 91 H390 Q409 96 432 96`,
  'maitreya-yard': `M17 65 Q38 74 79 74 Q239 77 403 74 Q440 74 464 64
    M22 56 Q52 63 91 62 Q107 61 115 44 H365 Q374 62 390 62 Q430 63 460 56`,
  'office-yard': `M10 63 Q42 86 98 86 Q235 89 378 86 Q440 86 470 63
    M17 55 Q47 70 96 68 Q111 66 122 51 H357 Q366 67 382 68 Q436 69 465 55
    M0 121 H77 M403 121 H480`,
  pool: 'M0 18 L91 51 M389 51 L480 18 M106 30 H373 M54 18 H114 M365 18 H425',
  'tower-yard': `M218 50 Q240 43 264 50 M213 66 Q240 57 269 66 M211 85 Q240 77 271 85
    M209 105 Q240 96 273 105 M205 125 Q240 114 277 125 M202 147 Q240 135 280 147
    M198 171 Q240 157 284 171 M192 197 Q240 184 292 197 M195 211 Q241 204 288 211`,
  'wealth-yard': `M46 54 Q82 73 141 73 Q242 75 341 73 Q402 73 435 54
    M49 42 Q74 57 121 57 Q137 54 143 42 H339 Q346 56 361 57 Q407 56 431 42`,
  'wenchang-yard': `M153 35 Q165 49 202 49 H279 Q317 49 328 35 M156 31 Q186 48 236 30 M246 30 Q293 48 325 31
    M121 87 Q140 100 181 100 H301 Q343 100 360 87
    M91 143 Q110 158 165 158 H315 Q372 158 391 143
    M93 136 Q106 144 146 143 H334 Q378 144 388 135`,
  'wenshu-yard': `M19 111 Q64 125 94 91 Q138 106 241 106 Q342 106 386 91 Q417 125 465 111
    M22 104 Q60 111 94 89 Q185 78 240 39 Q299 79 387 89 Q422 112 460 104`,
  'yaoshi-yard': `M20 59 Q53 72 116 72 Q240 74 365 72 Q426 72 460 59
    M24 51 Q48 57 97 57 Q114 56 128 29 H352 Q366 57 383 57 Q433 57 456 51`,
  panorama: `M237 65 Q249 67 258 53 L298 54 L301 65 L315 64
    M239 66 Q265 72 302 70 L314 65 M228 79 Q255 85 303 84 L319 77
    M208 133 Q242 142 268 139 L283 130 M214 124 L223 124 L231 112 L263 114 L268 124
    M215 125 Q240 132 267 129 L280 123
    M106 58 Q118 62 133 60 L146 58 M111 57 L117 51 H135 L140 57
    M56 93 L87 97 L110 93 M61 101 L89 104 L108 100 M67 90 L75 85 L93 86 L101 90
    M131 97 L149 100 L165 96 M130 106 L150 109 L166 104 M130 115 L151 119 L167 114
    M341 87 L365 92 L390 86 M347 87 Q362 85 366 77 Q370 84 382 86
    M391 129 L425 133 L433 128 M404 124 L414 116 L428 126
    M388 172 L429 178 L439 172 M393 168 Q408 166 415 157 Q423 166 433 168
    M56 180 L118 193 L156 175 M64 166 Q94 176 119 176 L150 161
    M76 169 L94 151 L125 155 L135 165 M60 180 L77 176
    M176 187 L197 191 M224 196 L248 198 L255 189 M183 179 L221 187 L242 177 M194 178 L201 170 L226 172 L230 180
    M152 48 H168 M152 42 H167 M153 37 H167 M153 32 H166 M154 27 H166 M154 23 H165 M154 19 H165 M154 15 H164`,
  'road-dizang-wealth': 'M89 51 L150 62 L174 58 M86 80 L157 89 L175 86 M249 86 Q278 92 365 62 L386 79 M267 62 Q316 54 338 30 L356 53 M269 65 L354 51',
  'road-gate-office': 'M131 102 Q152 112 201 111 H317 Q348 110 362 102 M198 95 Q244 101 302 94 M221 52 Q250 59 351 46 M245 51 L253 41 L330 35',
  'road-guanyin-wenshu': 'M22 24 L43 11 Q58 36 118 46 L135 44 M13 85 L36 73 Q62 88 134 92 L147 88 M188 65 Q209 73 323 63 M204 63 Q254 65 261 35 L361 23',
  'road-mahavira-guanyin': 'M63 57 Q84 57 99 43 Q114 58 176 64 L191 60 M222 37 Q246 50 308 32 Q317 50 340 41 M212 80 Q237 92 309 75 Q318 88 345 86',
  'road-maitreya-mahavira': 'M132 98 Q149 111 199 110 H313 Q352 110 371 98 M180 90 H322 M182 53 Q217 65 326 62 L352 54 M199 29 Q225 41 337 32 M227 30 L233 19 H303 L310 30',
  'road-office-maitreya': 'M25 6 L102 32 M125 41 Q191 72 212 58 M198 92 Q220 109 344 91 M214 65 Q231 78 318 69 M245 71 L256 51 L303 48',
  'road-pool-library': 'M164 97 Q182 110 322 100 M181 48 Q207 62 349 42 M206 45 Q234 46 241 32 L343 25 M207 89 L318 84',
  'road-tower-dizang': 'M237 120 L309 119 M257 97 L313 95 M257 86 Q280 81 304 85 M258 73 Q280 68 303 72 M260 59 Q281 55 301 58 M261 49 Q281 44 299 47 M263 37 Q281 32 298 36 M265 26 L281 22 L296 26',
  'road-wealth-pool': 'M14 50 Q68 64 101 36 Q112 52 159 57 M31 23 Q70 39 102 11 Q121 29 159 31',
  'road-wenchang-yaoshi': 'M168 45 L231 32 L270 50 M174 22 Q202 31 229 8 Q240 29 261 26 M200 93 Q223 108 393 85 M243 92 L263 69 L359 61',
  'road-wenshu-wenchang': 'M56 96 Q79 107 171 89 Q190 112 220 108 M93 94 L109 78 L163 74 M243 100 Q262 113 357 101 M251 61 Q275 73 353 60 M260 31 Q282 40 344 31',
  'road-yaoshi-tower': 'M38 92 L66 89 M100 84 L128 74 Q155 103 211 105 L220 101 M272 25 Q288 21 304 25 M268 45 Q288 40 307 44 M266 60 Q288 55 311 60 M263 79 Q288 74 314 78 M260 96 Q288 90 318 96 M256 122 Q288 116 321 122',
};

// [foot X, foot Y, beam height, beam half-width, power] in photo coordinates.
type Spot = [number, number, number, number, number?];
const bank = (xs: number[], y: number, height: number, width: number, power = 1): Spot[] =>
  xs.map(x => [x, y, height, width, power]);

const uplights: Record<string, Spot[]> = {
  gate: [...bank([74,409],195,119,13,.87), ...bank([178,305],201,131,12,.93), [242,113,44,79,.7]],
  'dizang-yard': [...bank([74,406],185,98,14), ...bank([173,307],209,125,13)],
  'guanyin-yard': [...bank([134,346],182,70,9), ...bank([190,293],199,91,10), ...bank([155,326],104,50,11,.7)],
  'library-yard': [...bank([88,186,294,392],219,74,10), ...bank([130,210,271,350],132,66,9,.75)],
  'mahavira-yard': [...bank([66,414],205,95,12), ...bank([194,286],222,117,14), [241,145,34,71,.74]],
  'maitreya-yard': [...bank([72,131,197,284,353,410],161,89,12)],
  'office-yard': [...bank([85,178,304,396],207,124,13), [240,121,36,65,.7]],
  pool: [...bank([133,347],136,101,21,.52)],
  'tower-yard': [...bank([209,273],231,45,16), ...[64,82,102,121,143,166,191].map((y,i):Spot=>[240,y,22,25+i*3,.82])],
  'wealth-yard': [...bank([84,174,306,396],211,139,15,.88)],
  'wenchang-yard': [...bank([119,202,278,362],224,70,9), ...bank([157,323],139,43,11), ...bank([187,294],87,40,9)],
  'wenshu-yard': [...bank([69,128,190,290,353,411],192,92,11)],
  'yaoshi-yard': [...bank([89,173,307,391],211,143,15)],
  panorama: [[160,48,37,9],[126,69,11,23],[88,111,15,23],[149,127,31,18],[365,105,17,21],[417,142,13,14],[410,197,26,24],
    ...bank([241,269,296],96,16,13), ...bank([219,244,263],149,15,10), ...bank([77,105,132],202,21,13), ...bank([196,222,240],210,19,5)],
  'road-gate-office': [...bank([159,205,286,333],166,61,9)],
  'road-office-maitreya': [...bank([224,257,297,325],135,37,7)],
  'road-maitreya-mahavira': [...bank([163,212,288,333],170,64,10)],
  'road-mahavira-guanyin': [...bank([84,134,168],113,53,8), ...bank([241,282,312],113,33,7)],
  'road-guanyin-wenshu': [...bank([67,102],133,49,8), ...bank([225,268,317],125,61,8)],
  'road-wenshu-wenchang': [[161,139,41,11],[302,136,37,32],[302,94,32,32]],
  'road-wenchang-yaoshi': [...bank([232,272,318,360],146,50,9)],
  'road-yaoshi-tower': [[288,121,104,24],[146,143,51,11],[188,147,45,10]],
  'road-tower-dizang': [[280,100,80,21],[275,148,30,32]],
  'road-dizang-wealth': [...bank([104,141],130,50,8), ...bank([274,306,344],133,60,10,.7)],
  'road-wealth-pool': [...bank([55,95,116,144],98,44,7)],
  'road-pool-library': [...bank([210,252,284],151,45,8), ...bank([239,287],86,36,10)],
};

// Only the alpha channel is used. Each beam opens out as it rises and
// fades before the next storey. The photo supplies all surface detail.
export function lightMask(key: string) {
  if (!rooflines[key]) return undefined;
  const far = key === 'panorama' || key.startsWith('road-');
  const radius = far ? 1.48 : 2.75;
  const beams = uplights[key]?.map(([x,y,h,w,power = 1]) =>
    `<g transform="translate(${x} ${y}) scale(${w} ${h})" opacity="${power * (far ? .72 : .94)}">
      <ellipse cy="-.46" rx="1.38" ry=".61" fill="url(#falloff)" opacity=".78"/>
      <ellipse cy="-.24" rx=".68" ry=".32" fill="url(#falloff)"/>
      <ellipse cy="-.07" rx=".38" ry=".12" opacity=".66" fill="url(#falloff)"/>
    </g>`).join('') ?? '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" preserveAspectRatio="none">
    <defs>
      <radialGradient id="falloff"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
      <filter id="soft" filterUnits="userSpaceOnUse" x="0" y="0" width="480" height="270"><feGaussianBlur stdDeviation="${radius}"/></filter>
    </defs>
    <path d="${rooflines[key]}" fill="none" stroke="white" stroke-width="${radius*1.65}" opacity=".88" filter="url(#soft)"/>
    ${beams}
  </svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
