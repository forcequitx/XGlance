/** Steps of the golden angle keep neighbouring letters of the alphabet far apart on the colour wheel. */
const GOLDEN_ANGLE = 137.508;
const FIRST_HUE = 319.236;
const letterHue = (letter: string) => Math.round((letter.charCodeAt(0) * GOLDEN_ANGLE + FIRST_HUE) % 360);

/** Letters on coloured discs, circling a centre at the given radius; decoration only. */
export function Orbit({ letters, radius, slow = false }: { letters: string[]; radius: number; slow?: boolean }) {
  const step = 360 / letters.length;
  return (
    <span class={`orbit ${slow ? 'slow' : ''}`} aria-hidden="true">
      {letters.map((letter, i) => (
        <span key={i} style={{ background: `hsl(${letterHue(letter)} 62% 50%)`, transform: `rotate(${step * i}deg) translateX(${radius}px) rotate(${-step * i}deg)` }}>
          <i>{letter.toUpperCase()}</i>
        </span>
      ))}
    </span>
  );
}
