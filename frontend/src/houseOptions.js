export function getSuggestionHouseOptions(houses) {
  return houses.map((house) => ({ label: house.name, value: house.name }));
}
