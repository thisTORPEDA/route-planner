export const createMarkerHTML = (color, count) => {
  const marker = document.createElement('div');
  marker.className = 'marker';
  marker.style.backgroundColor = color;
  marker.textContent = count;

  return marker;
};
