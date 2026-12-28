export const randomIntBetween = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
export const randomItem = list => list[randomIntBetween(0, list.length - 1)]
