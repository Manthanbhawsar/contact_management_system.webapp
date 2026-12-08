const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function AlphabetRail({ selectedLetter, onSelect }) {
  const handleSelect = (letter) => {
    if (!letter) {
      onSelect('');
      return;
    }
    onSelect(selectedLetter === letter ? '' : letter);
  };

  return (
    <nav
      aria-label="Filter contacts alphabetically"
      className="sticky top-[4.1rem] self-start shrink-0 w-9 sm:w-10 bg-white border border-slate-200 rounded-xl shadow-sm py-1.5 px-1 flex flex-col items-center gap-0.5 max-h-[calc(100vh-5rem)] overflow-y-auto select-none"
    >
      <button
        type="button"
        onClick={() => handleSelect('')}
        aria-pressed={selectedLetter === ''}
        aria-label="Show all letters"
        title="Show all contacts"
        className={`w-full py-1 rounded-md text-[10px] font-bold tracking-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          selectedLetter === ''
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95'
        }`}
      >
        All
      </button>

      <div className="w-5 h-px bg-slate-200 my-0.5" aria-hidden="true" />

      {ALPHABET.map((letter) => {
        const isActive = selectedLetter === letter;
        return (
          <button
            key={letter}
            type="button"
            onClick={() => handleSelect(letter)}
            aria-pressed={isActive}
            aria-label={`Filter contacts starting with ${letter}`}
            title={`Starts with ${letter}`}
            className={`w-7 h-6 rounded-md text-[11px] font-semibold flex items-center justify-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isActive
                ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-300'
                : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95'
            }`}
          >
            {letter}
          </button>
        );
      })}
    </nav>
  );
}
