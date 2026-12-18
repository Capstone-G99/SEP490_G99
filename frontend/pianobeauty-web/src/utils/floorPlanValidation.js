import { areaPoints, polygonsOverlap, wallAreaConflict } from './floorGeometry.js';

export function floorObstacleError(areas, walls) {
  for (let i = 0; i < areas.length; i++) {
    const other = areas
      .slice(i + 1)
      .find((area) => polygonsOverlap(areaPoints(areas[i]), areaPoints(area)));
    if (other) {
      return `Khu vực "${areas[i].name}" chồng lên khu vực "${other.name}". Hãy vẽ trong khoảng trống.`;
    }
  }
  for (const wall of walls) {
    const area = wallAreaConflict(wall, areas);
    if (area) {
      return `Đường phân chia đi vào khu vực "${area.name}". Chỉ được vẽ trong khoảng trống hoặc dọc biên khu vực.`;
    }
  }
  return '';
}
