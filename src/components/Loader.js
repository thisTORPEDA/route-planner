export const createLoader = () => {
  const loaderContainer = document.createElement('div');
  loaderContainer.id = 'map-loader';

  const spinnerWrapper = document.createElement('div');
  spinnerWrapper.className = 'loader-spinner-wrapper';

  const spinner = document.createElement('div');
  spinner.className = 'loader-spinner';
  spinnerWrapper.appendChild(spinner);

  const loadingText = document.createElement('div');
  loadingText.className = 'loader-text';
  loadingText.textContent = 'Загрузка дорожной сети...';

  loaderContainer.appendChild(spinnerWrapper);
  loaderContainer.appendChild(loadingText);

  return loaderContainer;
};
