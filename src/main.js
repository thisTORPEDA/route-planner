import { RoadNetwork } from './utils/routing.js';
import { createLoader } from './components/Loader.js';
import { createMarkerHTML } from './components/Marker.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.vectorgrid/dist/Leaflet.VectorGrid.js';
import JSZip from 'jszip';

const geojsonUrl = '/hotosm_are_roads_lines_geojson_min-2.zip';

const app = {
  map: null,
  roadNetwork: null,
  fullGeoJSON: null,
  markers: [],
  currentPath: null,
  roadLayer: null,
  loader: null,

  // Инициализация приложения
  init() {
    this.initializeMap();
    this.initializeLoader();
    this.loadGeoJSON();
  },

  // Инициализация карты
  initializeMap() {
    const osmTileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20,
      opacity: 0.3,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });

    this.map = L.map('map', {
      center: [25.2048, 55.2708],
      zoom: 17,
      minZoom: 16,
      maxZoom: 20,
      zoomControl: false,
      preferCanvas: true,
      attributionControl: false,
      zoomSnap: 0.1,
      zoomDelta: 0.3,
      layers: [osmTileLayer],
    });

    // Привязка обработчиков событий
    this.map.on('click', this.onMapClick.bind(this));
    this.map.on('moveend', this.onMapMoveEnd.bind(this));
  },

  // Инициализация лоадера
  initializeLoader() {
    this.loader = createLoader();
    document.getElementById('map').appendChild(this.loader);
  },

  showLoader(show) {
    this.loader.style.display = show ? 'flex' : 'none';
  },

  // Асинхронная загрузка и обработка GeoJSON
  async loadGeoJSON() {
    this.showLoader(true);
    try {
      const response = await fetch(geojsonUrl);
      if (!response.ok) {
        throw new Error(`Ошибка чтения GeoJSON: ${response.status}`);
      }

      const blob = await response.blob();
      const zip = new JSZip();
      const loadedZip = await zip.loadAsync(blob);

      let geoJsonFile = loadedZip.files['hotosm_are_roads_lines_geojson_min-2.json']; // JSON один в архиве

      const geoJsonText = await geoJsonFile.async('text');
      this.fullGeoJSON = JSON.parse(geoJsonText);

      this.displayGeoJSON(this.fullGeoJSON);
      this.updateRoadNetworkForVisibleArea();
    } catch (error) {
      console.error('Ошибка загрузки GeoJSON:', error);
    } finally {
      this.showLoader(false);
    }
  },

  // Обработчик клика по карте
  onMapClick(e) {
    if (this.markers.length >= 2) {
      this.clearAllState();
    }
    this.addMarker(e.latlng);
    if (this.markers.length === 2) {
      this.findPath();
    }
  },

  // Добавляет маркер на карту
  addMarker(latlng) {
    const isStart = this.markers.length === 0;
    const color = isStart ? '#4CAF50' : '#2196F3';

    const marker = L.marker(latlng, {
      icon: L.divIcon({
        className: 'custom-marker',
        html: createMarkerHTML(color, this.markers.length + 1),
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    }).addTo(this.map);

    marker.on('click', (e) => {
      this.removeMarker(marker);
      e.originalEvent.stopPropagation();
    });

    this.markers.push(marker);
  },

  // Удаляет конкретный маркер с карты
  removeMarker(markerToRemove) {
    this.map.removeLayer(markerToRemove);
    this.markers = this.markers.filter((m) => m !== markerToRemove);
    this.clearPath();
  },

  // Находит кратчайший путь между двумя маркерами
  findPath() {
    if (!this.roadNetwork || this.markers.length < 2) return;

    const startLatLng = this.markers[0].getLatLng();
    const endLatLng = this.markers[1].getLatLng();

    const startCoord = [startLatLng.lng, startLatLng.lat];
    const endCoord = [endLatLng.lng, endLatLng.lat];

    const result = this.roadNetwork.findShortestPath(startCoord, endCoord);
    if (result && result.path) {
      this.displayPath(result.path);
    }
  },

  // Отображает найденный путь
  displayPath(path) {
    this.clearPath();
    const latLngs = path.map((coord) => L.latLng(coord[1], coord[0]));
    this.currentPath = L.polyline(latLngs, {
      color: '#fc4356',
      weight: 4,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(this.map);
  },

  // Удаляет линию маршрута
  clearPath() {
    if (this.currentPath) {
      this.map.removeLayer(this.currentPath);
      this.currentPath = null;
    }
  },

  // Очищает все маркеры и маршрут
  clearAllState() {
    this.markers.forEach((marker) => this.map.removeLayer(marker));
    this.markers = [];
    this.clearPath();
  },

  onMapMoveEnd() {
    this.updateRoadNetworkForVisibleArea();
  },

  // Обновляет дорожную сеть, используя только видимые на карте
  updateRoadNetworkForVisibleArea() {
    if (!this.fullGeoJSON) return;
    const bounds = this.map.getBounds();
    const visibleGeoJSON = this.filterGeoJSONByBounds(this.fullGeoJSON, bounds);
    this.roadNetwork = new RoadNetwork(visibleGeoJSON);
  },

  // Фильтрует GeoJSON, оставляя только объекты в пределах видимой области карты
  filterGeoJSONByBounds(geojson, bounds) {
    const filteredFeatures = geojson.features.filter((feature) => {
      if (feature.geometry.type === 'LineString') {
        return feature.geometry.coordinates.some((coord) => {
          const latLng = L.latLng(coord[1], coord[0]);
          return bounds.contains(latLng);
        });
      }
      return false;
    });
    return {
      type: 'FeatureCollection',
      features: filteredFeatures,
    };
  },

  // Отображает GeoJSON данные на карте с помощью плагина VectorGrid
  displayGeoJSON(geojsonData) {
    if (this.roadLayer) {
      this.map.removeLayer(this.roadLayer);
    }
    this.roadLayer = L.vectorGrid
      .slicer(geojsonData, {
        rendererFactory: L.canvas.tile,
        vectorTileLayerStyles: {
          sliced: {
            color: `rgba(121, 121, 121, 0.5)`,
            opacity: 1,
            lineCap: 'round',
            lineJoin: 'round',
          },
        },
        interactive: false,
        maxZoom: 20,
        tolerance: 0.5,
      })
      .addTo(this.map);
  },
};

document.addEventListener('DOMContentLoaded', () => app.init());
