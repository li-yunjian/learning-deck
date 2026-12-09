/* Edit this array to personalize your deck. Give each card a unique id.
   Plain text is rendered safely; use \n for answer line breaks. */
window.LEARNING_DECK = [
  { id: 'regularization', category: 'Machine learning', question: 'Why does regularization help prevent overfitting?', answer: 'It penalizes model complexity, reducing the tendency to fit noise rather than generalizable patterns.' },
  { id: 'clt', category: 'Statistics', question: 'What does the central limit theorem tell us?', answer: 'For independent, identically distributed observations with finite, nonzero variance, the standardized sample mean converges in distribution to a standard normal distribution as sample size grows.' },
  { id: 'correlation', category: 'Causal inference', question: 'What is the difference between correlation and causation?', answer: 'Correlation measures association. Causation means an intervention on one variable changes the distribution of an outcome, under a specified causal model.' },
  { id: 'bootstrap', category: 'Statistics', question: 'Why do we sample with replacement in the nonparametric bootstrap?', answer: 'We treat the observed empirical distribution as an approximation to the population. Independent draws from it can include the same observation multiple times.' },
  { id: 'gradient', category: 'Optimization', question: 'What information does the gradient of a differentiable function provide?', answer: 'It points in the direction of steepest local increase under the Euclidean norm. Its negative points toward steepest local decrease.' },
  { id: 'biasvariance', category: 'Machine learning', question: 'What is the bias–variance trade-off?', answer: 'Under squared-error loss, prediction error decomposes into squared bias, variance and irreducible noise. More flexible models often lower bias but increase variance.' }
];
