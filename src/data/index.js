import {
  allPokemon as raw,
  eggGroupsLoaded as rawEggGroupsLoaded,
} from "./pokemon";

// Turn data into array
export const allPokemon = raw.map((p) => ({
  name: p.name,
  dex: p.dex,
  types: p.type.split("/").map((t) => t.trim().toLowerCase()),
  eggGroups: [],
}));

export const eggGroupsLoaded = rawEggGroupsLoaded.then(() => {
  allPokemon.forEach((pokemon, index) => {
    pokemon.eggGroups = raw[index].eggGroups;
  });

  return allPokemon;
});