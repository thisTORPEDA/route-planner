// Класс PriorityQueue - это очередь с приоритетом, реализованная на основе min-heap
// Используется в алгоритме Дейкстры для эффективного извлечения узла с наименьшим расстоянием
class PriorityQueue {
  constructor() {
    this.heap = [];
  }

  // Добавляет элемент в очередь с заданным приоритетом (расстоянием)
  // После добавления вызывает bubbleUp для восстановления структуры кучи
  enqueue(element, priority) {
    this.heap.push({ element, priority });
    this.bubbleUp(this.heap.length - 1);
  }

  // Извлекает элемент с наивысшим приоритетом (минимальным расстоянием) из очереди
  // После извлечения, последний элемент перемещается наверх и вызывается sinkDown
  dequeue() {
    if (this.isEmpty()) return null;

    const min = this.heap[0];
    const last = this.heap.pop();
    if (!this.isEmpty()) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return min;
  }

  // Проверяет, пуста ли очередь
  isEmpty() {
    return this.heap.length === 0;
  }

  // Перемещает элемент вверх по куче до тех пор, пока он не займет правильное место
  // Вызывается после добавления нового элемента
  bubbleUp(index) {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[index].priority >= this.heap[parentIndex].priority) {
        break;
      }
      [this.heap[index], this.heap[parentIndex]] = [this.heap[parentIndex], this.heap[index]];
      index = parentIndex;
    }
  }

  // Перемещает элемент вниз по куче до тех пор, пока он не займет правильное место
  // Вызывается после извлечения корневого элемента
  sinkDown(index) {
    const leftChildIndex = 2 * index + 1;
    const rightChildIndex = 2 * index + 2;
    let minIndex = index;

    if (leftChildIndex < this.heap.length && this.heap[leftChildIndex].priority < this.heap[minIndex].priority) {
      minIndex = leftChildIndex;
    }

    if (rightChildIndex < this.heap.length && this.heap[rightChildIndex].priority < this.heap[minIndex].priority) {
      minIndex = rightChildIndex;
    }

    if (minIndex !== index) {
      [this.heap[index], this.heap[minIndex]] = [this.heap[minIndex], this.heap[index]];
      this.sinkDown(minIndex);
    }
  }
}

// Класс RoadNetwork представляет дорожную сеть как граф
// Использует данные GeoJSON для построения графа и поиска кратчайших путей
export class RoadNetwork {
  constructor(geojson) {
    this.nodes = new Map();
    this.nodeCounter = 0; // Счетчик для присвоения уникальных ID узлам
    this.buildGraph(geojson);
  }

  // Строит граф из данных GeoJSON и проходится по линиям (LineString) и создает узлы и ребра между ними
  buildGraph(geojson) {
    geojson.features.forEach((feature) => {
      if (feature.geometry.type === 'LineString') {
        const coordinates = feature.geometry.coordinates;

        for (let i = 0; i < coordinates.length - 1; i++) {
          const startCoord = coordinates[i];
          const endCoord = coordinates[i + 1];

          // Получает или создает узлы для каждой пары координат
          const startNode = this.getOrCreateNode(startCoord);
          const endNode = this.getOrCreateNode(endCoord);

          // Вычисляет "расстояние" между узлами (в данном случае, евклидово расстояние)
          const distance = this._calculateDistance(startCoord, endCoord);

          // Добавляет ребра в обе стороны (дорога считается двусторонней)
          this.addEdge(startNode, endNode, distance);
          this.addEdge(endNode, startNode, distance);
        }
      }
    });
  }

  // Получает узел по координатам, или создает новый если его нет
  getOrCreateNode(coord) {
    const key = this.coordToKey(coord);
    if (!this.nodes.has(key)) {
      this.nodes.set(key, {
        id: this.nodeCounter++,
        coord: coord,
        edges: [],
      });
    }
    return this.nodes.get(key);
  }

  // Добавляет ребро от одного узла к другому с заданным расстоянием
  addEdge(fromNode, toNode, distance) {
    fromNode.edges.push({
      to: toNode,
      distance: distance,
    });
  }

  coordToKey(coord) {
    return `${coord[0].toFixed(6)},${coord[1].toFixed(6)}`;
  }

  // Вычисляет расстояние между двумя координатами
  _calculateDistance(coord1, coord2) {
    const dx = coord1[0] - coord2[0];
    const dy = coord1[1] - coord2[1];
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Находит ближайший узел к заданной точке в пределах максимального расстояния
  findNearestNode(pointCoord, maxDistance) {
    let nearestNode = null;
    let minDistance = Infinity;

    for (const node of this.nodes.values()) {
      const distance = this._calculateDistance(pointCoord, node.coord);
      if (distance < minDistance && distance <= maxDistance) {
        minDistance = distance;
        nearestNode = node;
      }
    }

    return nearestNode;
  }

  // Находит кратчайший путь между двумя координатами, используя алгоритм Дейкстры
  findShortestPath(startCoord, endCoord, maxSearchDistance = 0.001) {
    const startNode = this.findNearestNode(startCoord, maxSearchDistance);
    const endNode = this.findNearestNode(endCoord, maxSearchDistance);

    if (!startNode || !endNode) {
      console.warn('Не удалось найти начальный или конечный узел в пределах допустимого расстояния');
      return null;
    }

    const distances = new Map(); // Хранит минимальные расстояния от начального узла
    const previous = new Map(); // Хранит "родительские" узлы для восстановления пути
    const queue = new PriorityQueue(); // Очередь с приоритетом для выбора следующего узла
    const visited = new Set(); // Множество пройденных узлов

    distances.set(startNode.id, 0);
    queue.enqueue(startNode, 0);

    while (!queue.isEmpty()) {
      const { element: currentNode, priority: currentDistance } = queue.dequeue();

      // Если достигли конечного узла, восстанавливаем и возвращаем путь
      if (currentNode === endNode) {
        return this.reconstructPath(previous, startNode, endNode);
      }

      // Пропускаем уже посещенные или устаревшие узлы
      if (visited.has(currentNode.id) || currentDistance > distances.get(currentNode.id)) {
        continue;
      }

      visited.add(currentNode.id);

      for (const edge of currentNode.edges) {
        const neighbor = edge.to;
        const newDistance = currentDistance + edge.distance;

        if (newDistance < (distances.get(neighbor.id) || Infinity)) {
          distances.set(neighbor.id, newDistance);
          previous.set(neighbor.id, currentNode);
          queue.enqueue(neighbor, newDistance);
        }
      }
    }

    return null;
  }

  // Восстанавливает путь от конечного узла к начальному
  reconstructPath(previous, startNode, endNode) {
    const path = [];
    let currentNode = endNode;
    let totalDistance = 0;

    // Идем от конечного узла назад
    while (currentNode && currentNode !== startNode) {
      path.unshift(currentNode.coord);
      const prevNode = previous.get(currentNode.id);

      if (!prevNode) {
        return null;
      }

      const edge = prevNode.edges.find((e) => e.to.id === currentNode.id);
      if (edge) {
        totalDistance += edge.distance;
      }

      currentNode = prevNode;
    }

    if (currentNode === startNode) {
      path.unshift(startNode.coord);
    } else {
      return null;
    }

    return {
      path: path,
      distance: totalDistance,
      nodes: path.length,
    };
  }
}
