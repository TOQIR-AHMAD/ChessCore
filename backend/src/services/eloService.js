const K_FACTOR_NEW = 32;    // < 30 games
const K_FACTOR_ESTABLISHED = 16; // >= 30 games

function getKFactor(gamesPlayed) {
  return gamesPlayed < 30 ? K_FACTOR_NEW : K_FACTOR_ESTABLISHED;
}

function expectedScore(ratingA, ratingB) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function calculateElo(whiteRating, blackRating, result, whiteGames, blackGames) {
  // result: 'white' | 'black' | 'draw'
  const whiteScore = result === 'white' ? 1 : result === 'draw' ? 0.5 : 0;
  const blackScore = 1 - whiteScore;

  const expectedWhite = expectedScore(whiteRating, blackRating);
  const expectedBlack = expectedScore(blackRating, whiteRating);

  const kWhite = getKFactor(whiteGames);
  const kBlack = getKFactor(blackGames);

  const newWhiteRating = Math.round(whiteRating + kWhite * (whiteScore - expectedWhite));
  const newBlackRating = Math.round(blackRating + kBlack * (blackScore - expectedBlack));

  return {
    newWhiteRating: Math.max(100, newWhiteRating),
    newBlackRating: Math.max(100, newBlackRating),
    whiteChange: newWhiteRating - whiteRating,
    blackChange: newBlackRating - blackRating,
  };
}
