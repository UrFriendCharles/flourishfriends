export function CityClues({ cities }: { cities: readonly string[] }) {
  return (
    <ol aria-label="Three city clues" className="flex w-full max-w-md flex-col gap-2 py-2">
      {cities.map((city, index) => (
        <li key={city} className="flex items-center gap-4 rounded-2xl border border-teal-300/25 bg-teal-400/10 px-5 py-3 md:py-5">
          <span aria-hidden="true" className="text-sm font-bold text-teal-300">0{index + 1}</span>
          <span className="text-xl font-black text-white md:text-3xl">{city}</span>
        </li>
      ))}
    </ol>
  );
}
