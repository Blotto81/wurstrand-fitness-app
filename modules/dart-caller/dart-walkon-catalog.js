// Final walk-ons are pre-mixed per recording: audience, personal song and MC.
// Only add finished, available audio files. No fake MC records or missing URLs.
window.WRCDartWalkOnCatalog = {
  players: {
    thorsten: { nickname: "Mastermind", image: "player-assets/thorsten.png" },
    basti: { nickname: "The Young Gun", image: "player-assets/basti.png" },
    marian: { nickname: "Gomesch", image: "player-assets/marian-gomesch.png" },
    fabi: { nickname: "The Grandmaster", image: "player-assets/fabi.png" }
  },
  recordings: [
    { player: "basti", mc: "Hartmut", language: "de",
      src: "modules/dart-caller/walk-ons/basti-hartmut-de-mein-ding-arena-03.mp3" },
    { player: "basti", mc: "Hartmut", language: "en",
      src: "modules/dart-caller/walk-ons/basti-hartmut-en-mein-ding-arena-01.mp3" },
    { player: "fabi", mc: "Hartmut", language: "de",
      src: "modules/dart-caller/walk-ons/fabi-hartmut-de-angels-arena-01.mp3" },
    { player: "fabi", mc: "Hartmut", language: "en",
      src: "modules/dart-caller/walk-ons/fabi-hartmut-en-angels-arena-01.mp3" },
    { player: "thorsten", mc: "Hartmut", language: "de",
      src: "modules/dart-caller/walk-ons/thorsten-hartmut-de-hooked-on-a-feeling-arena-01.mp3" },
    { player: "thorsten", mc: "Hartmut", language: "en",
      src: "modules/dart-caller/walk-ons/thorsten-hartmut-en-hooked-on-a-feeling-arena-01.mp3" },
    { player: "marian", mc: "Hartmut", language: "de",
      src: "modules/dart-caller/walk-ons/marian-hartmut-de-one-week-arena-01.mp3" },
    { player: "marian", mc: "Hartmut", language: "en",
      src: "modules/dart-caller/walk-ons/marian-hartmut-en-one-week-arena-01.mp3" },
    { player: "basti", mc: "Judith", language: "en",
      src: "modules/dart-caller/walk-ons/basti-judith-en-mein-ding-arena-01.mp3" },
    { player: "fabi", mc: "Judith", language: "en",
      src: "modules/dart-caller/walk-ons/fabi-judith-en-angels-arena-01.mp3" },
    { player: "thorsten", mc: "Judith", language: "en",
      src: "modules/dart-caller/walk-ons/thorsten-judith-en-hooked-on-a-feeling-arena-01.mp3" },
    { player: "marian", mc: "Judith", language: "en",
      src: "modules/dart-caller/walk-ons/marian-judith-en-one-week-arena-01.mp3" }
  ]
};
