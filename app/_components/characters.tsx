import { useEffect, useRef } from "react";

const tau = 2 * Math.PI;
const degrees = 360 / tau;

// Two equal-length links, with the knee in front of the hip-to-ankle line.
function poseLeg(leg: SVGGElement, dx: number, dy: number, length: number) {
  const angle = -Math.atan2(dx, dy) * degrees;
  const bend = Math.acos(Math.min(1, Math.hypot(dx, dy) / (2 * length))) * degrees;
  const shin = leg.lastElementChild!;
  leg.setAttribute("transform", `rotate(${angle - bend})`);
  shin.setAttribute("transform", `translate(0 ${length}) rotate(${2 * bend})`);
  shin.lastElementChild!.setAttribute(
    "transform",
    `translate(0 ${length}) rotate(${-angle - bend})`,
  );
}

function Leg({ far, riding }: { far?: boolean; riding?: boolean }) {
  const length = riding ? 32 : 47;
  const width = riding ? 8 : 12;
  return (
    <g data-leg={far ? "far" : "near"} fill={far ? "#e4cda2" : "#fff4d9"}>
      <path
        d={`M-${width} 0a${width} ${width} 0 0 1 ${2 * width} 0v${length + 2}h-${2 * width}Z`}
      />
      <g transform={`translate(0 ${length})`}>
        <path d={`M-${width} -3v${length + 2}h${width * 2}V-3`} />
        <path d={`M${3 - width} 3v${length - 8}`} stroke="#c6a773" strokeWidth=".8" />
        <g transform={`translate(0 ${length})`}>
          <path d="M-5-1H5L8 5H-6Z" fill="#e79a62" />
          <path d="M-6 2Q0 5 5 1L13 5Q21 5 20 10H-7Z" fill={riding ? "#964823" : "#fffdf2"} />
          <path d="M-6 8H19M6 5L8 3M9 6L11 4" fill="none" strokeWidth="1" />
        </g>
      </g>
    </g>
  );
}

export function Walker() {
  return (
    <svg
      viewBox="0 0 222 194"
      aria-hidden="true"
      fill="#ffba80"
      stroke="#432b16"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse cx="69" cy="190" rx="53" ry="2" fill="#a66934" opacity=".32" stroke="none" />
      <g style={{ transform: "translateY(var(--rise,0px))" }}>
        <g transform="translate(69 91)">
          <Leg far />
          <Leg />
        </g>
        <path d="M62 85L81 84L86 103L67 97L52 102Z" fill="#fff3d7" />
        <path d="M75 42L91 65L106 90L99 95L79 75" fill="#b93312" />
        <path d="M99 94L106 90L113 100Q110 106 105 100L103 97Z" />
        <path d="M72 41L74 26C65 17 78 4 86 14L91 24L88 25Q90 33 80 32L82 42Z" />
        <path
          d="M86 14Q75 17 78 22Q68 21 74 30L68 39Q57 48 31 45C51 39 28 37 47 31Q34 33 36 27C54 31 57 11 69 11Q86 4 86 14Z"
          fill="#4a2a12"
        />
        <path
          d="M35 40Q54 40 59 26M50 43Q68 33 65 25M42 34Q57 31 68 17L76 14"
          stroke="#b67a32"
          strokeWidth="1.1"
          fill="none"
        />
        <path d="M78 19L87 18M85 28L88 28" />
        <circle cx="85" cy="19" r="3.5" fill="#201b15" />
        <circle cx="76" cy="25" r="1.8" fill="#ffce45" />
        <path d="M71 37L81 39L92 60Q92 68 84 72L85 81Q67 87 51 80L59 54Z" fill="#da421c" />
        <path d="M54 75Q69 81 83 76M73 41L80 42" stroke="#ff985d" fill="none" />
        <g style={{ transform: "rotate(var(--swing,0deg))", transformOrigin: "68px 49px" }}>
          <path d="M39 78Q16 48 24 47Q30 45 46 73M40 73Q29 47 37 50L50 73" fill="#e5a346" />
          <path d="M36 76Q6 68 21 64L28 71Q15 53 28 62Z" fill="#67822e" />
          <path d="M28 69L58 76L54 113Q34 115 17 101Z" fill="#fff5d8" />
          <path d="M28 73Q60 31 69 46L56 86" stroke="#513219" fill="none" strokeWidth="4" />
          <path d="M28 73Q60 31 69 46L56 86" stroke="#f8d998" fill="none" strokeWidth="2" />
          <path d="M60 49Q73 34 76 51L65 74L59 97L47 95L49 72Z" fill="#de431e" />
          <path d="M48 90L60 92M54 70L63 53" fill="none" stroke="#862c13" />
          <path d="M49 96L56 97L55 105Q46 113 46 104Z" />
        </g>
        <path d="M111 101Q143 144 192 156" stroke="#c64023" strokeWidth="2" fill="none" />
      </g>
      <ellipse cx="177" cy="190" rx="31" ry="2" fill="#a66934" opacity=".32" stroke="none" />
      <g fill="#fff7e2">
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${i % 2 ? 186 : 157} 170)`}>
            <path
              style={{ transform: `rotate(var(--paw${i === 1 || i === 2 ? 1 : 0},0deg))` }}
              d="M-4-2L-4 9L-2 18Q1 22 7 19L3 15L4 0"
              fill={i < 2 ? "#dfbc85" : "#fff9e3"}
            />
          </g>
        ))}
        <path
          style={{ transform: "rotate(var(--wag,0deg))", transformOrigin: "153px 161px" }}
          d="M154 165Q137 154 149 143Q146 153 159 159Z"
        />
        <path d="M153 173Q142 154 163 157L181 157Q187 155 189 147L200 154L193 170Q189 177 177 172Q168 168 162 174" />
        <path
          d="M151 162Q152 155 167 158Q171 162 162 166Q155 173 151 162Z"
          fill="#ac521e"
          stroke="none"
        />
        <path d="M187 157L197 162" stroke="#d63e19" strokeWidth="4" />
        <path d="M191 151Q192 136 202 141L208 148L218 147Q217 158 204 157L199 160Z" />
        <path d="M197 142Q181 135 187 149Q195 158 197 142Z" fill="#984616" />
        <circle cx="203" cy="146" r="1.3" fill="#251908" />
        <circle cx="217" cy="148" r="2" fill="#251908" />
      </g>
    </svg>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 133)`} fill="none">
      <circle r="32" strokeWidth="4" />
      <circle r="30" stroke="#bf8545" strokeWidth="1.2" />
      <g style={{ transform: "rotate(var(--spin,0deg))" }} stroke="#876234" strokeWidth=".7">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} transform={`rotate(${18 * i})`} d="M0 -29L0 29" />
        ))}
        <path d="M0 -29V-23" stroke="#3f2417" strokeWidth="2" />
      </g>
      <circle r="3" fill="#be8538" />
    </g>
  );
}

export function Cyclist() {
  return (
    <svg
      viewBox="0 0 180 172"
      aria-hidden="true"
      stroke="#352b19"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="#feb779"
    >
      <ellipse cx="88" cy="167" rx="74" ry="2.2" fill="#946134" stroke="none" opacity=".35" />
      <Wheel x={36} />
      <Wheel x={139} />
      <g transform="translate(64 82)">
        <Leg far riding />
      </g>
      <path
        d="M36 133L62 86L82 137L36 133M68 101L119 96M82 137L122 107M139 133L124 115L110 76L119 72"
        stroke="#19392a"
        strokeWidth="4"
        fill="none"
      />
      <circle cx="82" cy="137" r="9" fill="#cba04b" />
      <path
        d="M69 137H95"
        strokeWidth="3"
        style={{ transformOrigin: "82px 137px", transform: "rotate(var(--spin,0deg))" }}
      />
      <path d="M51 87Q54 77 76 83L76 86Z" fill="#843c15" />
      <path d="M49 71Q67 61 71 74L79 87L57 89Z" fill="#fff1ce" />
      <g transform="translate(64 82)">
        <Leg riding />
      </g>
      <path d="M83 38L86 25Q76 6 95 14L102 26L99 27Q100 34 92 32L89 43Z" />
      <path d="M82 32Q69 16 88 13L98 16L91 22Q83 19 87 27Z" fill="#4e301a" />
      <path d="M74 22Q74 3 94 10L105 7Q104 12 99 13Z" fill="#ffbd2e" />
      <path d="M96 22H97M96 30H98" strokeWidth="2" />
      <path d="M79 32L92 39L88 48L69 79L45 72Q59 41 79 32Z" fill="#ffbf21" />
      <path d="M89 36Q78 28 58 65" fill="none" stroke="#5c4c22" strokeWidth="4" />
      <path d="M43 51L66 66L53 82Q48 86 29 70Z" fill="#7b8629" />
      <path d="M37 61Q45 77 60 68" fill="none" />
      <path d="M76 49L93 67L113 71L117 77L108 76L89 71L72 57" />
      <path d="M83 42L94 56L82 66L71 53Q69 41 83 42Z" fill="#ffcf3b" />
      <path
        d="M138 82Q112 49 132 62L138 74Q142 42 147 60L144 74Q165 47 158 66L147 83Z"
        fill="#668030"
      />
      <path d="M118 79L155 77L150 98L124 99Z" fill="#da9843" />
      <path
        d="M123 83L152 82M125 88L150 87M126 93L149 92M130 80L133 98M139 79L140 98M148 78L146 97"
        stroke="#9b591b"
        strokeWidth="1"
      />
      <path d="M125 77Q116 55 131 68L139 78Z" fill="#f7c777" />
      <circle cx="149" cy="67" r="4" fill="#e35528" />
    </svg>
  );
}

export function useStreetMotion(paused: boolean) {
  const street = useRef<HTMLDivElement>(null);
  const distance = useRef({ walk: 0, ride: 0 });
  useEffect(() => {
    const root = street.current!;
    const walk = root.querySelector<HTMLElement>('[data-actor="dog"]')!;
    const ride = root.querySelector<HTMLElement>('[data-actor="bike"]')!;
    const legs = (actor: HTMLElement) =>
      Array.from(actor.querySelectorAll<SVGGElement>("[data-leg]"));
    const trousers = legs(walk);
    const pedals = legs(ride);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previous = 0;
    const draw = (now: number) => {
      const dt = previous ? Math.min(50, now - previous) / 1000 : 0;
      previous = now;
      const { walk: w, ride: r } = distance.current;
      const stride = w / 126 + 0.05;
      const spin = r / 32;
      const rise = -4 * Math.sin(stride * tau) ** 2;
      walk.style.setProperty("--rise", rise + "px");
      walk.style.setProperty("--swing", Math.cos(stride * tau) * 20 + "deg");
      walk.style.setProperty("--wag", Math.sin(stride * tau * 3) * 24 + "deg");
      // Feet travel backwards at pavement speed through the planted half of each step.
      for (let i = 0; i < 2; i++) {
        const phase = (stride + i / 2) % 1;
        const dx = phase < 0.5 ? 31.5 - 126 * phase : -31.5 * Math.cos(tau * (phase - 0.5));
        const lift = phase < 0.5 ? 0 : -15 * Math.sin(tau * phase);
        poseLeg(trousers[i], dx, 89 - rise - lift, 47);
        walk.style.setProperty("--paw" + i, (i ? 1 : -1) * Math.cos(stride * tau * 2) * 33 + "deg");
        const angle = spin + i * Math.PI;
        poseLeg(pedals[i], 12 + 13 * Math.cos(angle), 46 + 13 * Math.sin(angle), 32);
      }
      ride.style.setProperty("--spin", spin * degrees + "deg");
      for (const [actor, travel, size, start] of [
        [walk, w, 222, 0.36],
        [ride, r, 180, 0.61],
      ] as const) {
        const width = actor.offsetWidth;
        const total = root.clientWidth + width;
        const x =
          ((root.clientWidth * start + width / 2 + (travel * width) / size) % total) - width;
        const visible = x >= 0 && x + width <= root.clientWidth;
        if ((actor.tabIndex === 0) !== visible) actor.tabIndex = visible ? 0 : -1;
        actor.style.transform = `translate3d(${x}px,0,0)`;
      }
      if (!paused && !reduced.matches && !document.hidden) {
        if (walk.dataset.speaking !== "true") distance.current.walk += dt * 110;
        if (ride.dataset.speaking !== "true") distance.current.ride += dt * 245;
        frame = requestAnimationFrame(draw);
      }
    };
    function restart() {
      cancelAnimationFrame(frame);
      previous = 0;
      draw(performance.now());
    }
    const observer = new ResizeObserver(restart);
    observer.observe(root);
    reduced.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    restart();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [paused]);
  return street;
}
