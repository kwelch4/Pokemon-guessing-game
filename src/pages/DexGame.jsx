import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { allPokemon, eggGroupsLoaded } from "../data";
import { GEN_STARTS, pick, normalize } from "../utils";
import PokeTile from "../components/PokeTile";
import TypeBadge from "../components/TypeBadge";
import Field from "../components/Field";
import StatsBar from "../components/StatsBar";

const GEN_OPTIONS = Array.from({ length: 9 }, (_, i) => ({
  value: i + 1,
  label: `Gen ${i + 1}`,
}));

export default function DexGame() {
  const [settings, setSettings] = useState({
    startGen: 1, endGen: 9, difficulty: 1, mode: 1,
  });
  const [playing, setPlaying] = useState(false);
  const [pool, setPool] = useState([]);
  const [target, setTarget] = useState(null);
  const [tiles, setTiles] = useState([]);       // newest first
  const [message, setMessage] = useState("");
  const [roundOver, setRoundOver] = useState(false);
  const [stats, setStats] = useState({ correct: 0, total: 0 });
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [eggPool, setEggPool] = useState([]);
  const [eggGuessed, setEggGuessed] = useState([]);
  const inputRef = useRef(null);

  const set = (key) => (value) => setSettings((s) => ({ ...s, [key]: value }));

  useEffect(() => {
    if (playing) inputRef.current?.focus();
  }, [playing, target, roundOver]);

  const newRound = (fromPool = pool) => {
  const newTarget = pick(fromPool);

  setTarget(newTarget);
  setTiles([]);
  setEggGuessed([]);

  if (settings.difficulty === 3 && settings.mode === 3) {
    const matchingGroups = newTarget.eggGroups || [];

   const matchingPokemon = fromPool.filter((p) => {
  const groups = p.eggGroups || [];

  if (matchingGroups.length === 1) {
    return groups.includes(matchingGroups[0]);
  }

  if (matchingGroups.length === 2) {
    return (
      groups.length === 2 &&
      matchingGroups.every((group) => groups.includes(group))
    );
  }

  return false;
});

    setEggPool(matchingPokemon);
  } else {
    setEggPool([]);
  }

  setMessage("Make a guess");
  setRoundOver(false);
  setInput("");
};

  const startGame = async () => {
    if (settings.endGen < settings.startGen) {
      setError("End gen can't be before the starting gen!");
      return;
    }
    setError("");
    await eggGroupsLoaded;
    
    const newPool = allPokemon.filter(
      (p) => p.dex >= GEN_STARTS[settings.startGen] &&
             p.dex < GEN_STARTS[settings.endGen + 1]
    );
    setPool(newPool);
    setStats({ correct: 0, total: 0 });
    setPlaying(true);
    newRound(newPool);
  };

  const endGame = () => {
    setPlaying(false);
    setTarget(null);
    setTiles([]);
    setMessage("");
  };

  const recordGuess = (isCorrect) =>
    setStats((s) => ({ correct: s.correct + (isCorrect ? 1 : 0), total: s.total + 1 }));

  const handleSubmit = (e) => {
  e.preventDefault();

  if (roundOver) return newRound();

  const guess = normalize(input);
  if (!guess) return setMessage("Please enter a guess");

  const guessedPokemon = allPokemon.find(
    (p) => p.name.toUpperCase() === guess
  );

  const alreadyGuessed = settings.mode === 3
    ? eggGuessed.some((p) => p.name === guessedPokemon?.name)
    : false;

  if (alreadyGuessed) {
    setInput("");
    return setMessage("You already guessed that!");
  }

  const isCorrect = guess === target.name.toUpperCase();

  // Egg group guess all mode
  if (settings.difficulty === 3 && settings.mode === 3) {
    const matchingGroups = target.eggGroups || [];

    const matchingPokemon = pool.filter((p) => {
  const groups = p.eggGroups || [];

  if (matchingGroups.length === 1) {
    return groups.includes(matchingGroups[0]);
  }

  if (matchingGroups.length === 2) {
    return (
      groups.length === 2 &&
      matchingGroups.every((group) => groups.includes(group))
    );
  }

  return false;
});

    setEggPool(matchingPokemon);

    const isInPool = matchingPokemon.some(
      (p) => p.name.toUpperCase() === guess
    );

    setInput("");

    if (!isInPool) {
      recordGuess(false);
      return setMessage("Incorrect.");
    }

    if (eggGuessed.some((p) => p.name === guessedPokemon.name)) {
      return setMessage("You already guessed that!");
    }

    recordGuess(true);

    const nextGuessed = [...eggGuessed, guessedPokemon];
    setEggGuessed(nextGuessed);

    setTiles((t) => [
      { p: guessedPokemon, badge: { text: "Correct!", kind: "match" } },
      ...t,
    ]);

    const remaining = matchingPokemon.length - nextGuessed.length;

    if (remaining === 0) {
      setMessage("You guessed every Pokémon in those egg groups!");
      return setRoundOver(true);
    }

    return setMessage(`Correct! ${remaining} Pokémon remaining.`);
  }

  // original modes
  recordGuess(isCorrect);
  setInput("");

  if (isCorrect) {
    setMessage("Correct!");
    setTiles((t) => [
      { p: target, badge: { text: "Correct!", kind: "match" } },
      ...t,
    ]);
    return setRoundOver(true);
  }

  if (settings.mode === 1) {
    setMessage(`Incorrect! The answer was ${target.name}`);
    setTiles([
      { p: target, badge: { text: "Correct Pokemon", kind: "match" } },
      ...(guessedPokemon
        ? [{ p: guessedPokemon, badge: { text: "Wrong", kind: "wrong" } }]
        : []),
    ]);
    return setRoundOver(true);
  }

  if (!guessedPokemon) {
    return setMessage("Incorrect and not a valid Pokemon name");
  }

  const higher = guessedPokemon.dex > target.dex;

  setMessage(higher ? "Too high!" : "Too low!");

  setTiles((t) => [
    {
      p: guessedPokemon,
      badge: {
        text: higher ? "Too high in dex" : "Too low in dex",
        kind: "wrong",
      },
    },
    ...t,
  ]);
};

  const giveUp = () => {
  if (settings.difficulty === 3 && settings.mode === 3) {
    setEggGuessed(eggPool);
    setMessage("The remaining Pokémon have been revealed!");
    setStats((s) => ({ ...s, total: s.total + 1 }));
    setRoundOver(true);
    return;
  }

  setMessage(`The correct answer was ${target.name}`);
  setTiles((t) => [
    { p: target, badge: { text: "Target", kind: "match" } },
    ...t,
  ]);
  setStats((s) => ({ ...s, total: s.total + 1 }));
  setRoundOver(true);
};
  return (
    <main className="page">
      <Link to="/" className="back-link">← Home</Link>
      <h1 className="title">Guess by Dex Number</h1>

      {!playing ? (
        <section className="card">
          <Field label="Start with gen" value={settings.startGen} onChange={set("startGen")} options={GEN_OPTIONS} />
          <Field label="End with gen" value={settings.endGen} onChange={set("endGen")} options={GEN_OPTIONS} />
          <Field
            label="Game mode" value={settings.difficulty} onChange={set("difficulty")}
            options={[
              { value: 1, label: "Guess by dex number + types" },
              { value: 2, label: "Guess by dex number only (hard!)" },
              { value: 3, label: "Guess by dex number + egg group"}
            ]}
          />
          <Field
            label="Mode" value={settings.mode} onChange={set("mode")}
            options={
          // only egg group game mode gets guess all
          settings.difficulty === 3? [
            { value: 1, label: "One guess per Pokémon" },
            { value: 2, label: "Guess until correct" },
            { value: 3, label: "Guess all in that range (egg groups only)" },
          ]
          : [
            { value: 1, label: "One guess per Pokémon" },
            { value: 2, label: "Guess until correct" },
        ]}
          />
          {error && <p className="error">{error}</p>}
          <button className="btn btn--primary" onClick={startGame}>Start Game</button>
        </section>
      ) : (
        <>
          <StatsBar stats={stats} />

          

<section className="card card--prompt">

  {settings.difficulty === 3 && settings.mode === 3 ? (
    <>
      <div className="prompt-dex">
        #{GEN_STARTS[settings.startGen]}–#
        {GEN_STARTS[settings.endGen + 1] - 1}
      </div>

      <div className="prompt-types">
        {target.eggGroups?.length > 0 ? (
          target.eggGroups.map((group) => (
            <span key={group} className="egg-group-badge">
              {group}
            </span>
          ))
        ) : (
          <span>Egg groups unavailable</span>
        )}
      </div>
    </>
  ) : (
    <>
      <div className="prompt-dex">#{target.dex}</div>

      {settings.difficulty === 1 && (
        <div className="prompt-types">
          {target.types.map((t) => (
            <TypeBadge key={t} type={t} />
          ))}
        </div>
      )}

      {settings.difficulty === 3 && (
        <div className="prompt-types">
          {target.eggGroups?.map((group) => (
            <span key={group} className="egg-group-badge">
              {group}
            </span>
          ))}
        </div>
      )}
    </>
  )}

  <p className="message">{message}</p>

  <form onSubmit={handleSubmit} className="guess-form">
    <input
      ref={inputRef}
      value={input}
      onChange={(e) => setInput(e.target.value)}
      placeholder={roundOver ? "Press Enter for next round…" : "Enter your guess"}
      readOnly={roundOver}
      autoComplete="off"
    />

    <button className="btn btn--primary" type="submit">
      {roundOver ? "Next →" : "Submit"}
    </button>

    {settings.mode >= 2 && !roundOver && (
      <button type="button" className="btn" onClick={giveUp}>
        I don't know
      </button>
    )}

    <button type="button" className="btn btn--danger" onClick={endGame}>
      End game
    </button>
  </form>
</section>


{settings.difficulty === 3 && settings.mode === 3 ? (
  <>
    <h3 className="section-title">
      Guessed Pokémon ({eggGuessed.length}/{eggPool.length})
    </h3>

    <div className="grid grid--labeled">
      {eggPool.map((p, i) => {
        const found = eggGuessed.some((g) => g.name === p.name);

        return (
          <PokeTile
            key={`${p.name}-${i}`}
            pokemon={found ? p : null}
            showName={found}
          />
        );
      })}
    </div>
  </>
) : (
  tiles.length > 0 && (
    <>
      <h3 className="section-title">Guessed Pokémon</h3>
      <div className="grid grid--labeled">
        {tiles.map((t, i) => (
          <PokeTile
            key={`${t.p.name}-${i}`}
            pokemon={t.p}
            showName
            badge={t.badge}
          />
        ))}
      </div>
    </>
  )
)}
        </>
      )}
    </main>
  );
}