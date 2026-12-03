"""Check the rendered cathedral against the street mesh input. Run with Python + Shapely 2 and Node."""
import json
from pathlib import Path
import subprocess

from shapely import LineString, MultiPoint, Polygon, unary_union

repo = Path(__file__).resolve().parents[1]
# Use the actual model transform, including all trim, spires, roofs and buttresses.
project_model = """
import { createLandmarks } from './src/landmarks.ts';
import { Vector3 } from 'three';
const church = createLandmarks().getObjectByName('cathedral');
church.updateMatrixWorld(true);
const vertex = new Vector3(), points = [];
church.traverse(mesh => {
  if (!mesh.isMesh) return;
  const positions = mesh.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    points.push([vertex.x * 116, vertex.z * 116]);
  }
});
process.stdout.write(JSON.stringify(points));
"""
points = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e", project_model], cwd=repo
))
cathedral = MultiPoint(points).convex_hull
streets = json.loads((repo / "src/data/streets.json").read_text())


def polygon(rings):
    metres = [[(x * .116, z * .116) for x, z in loop] for loop in rings]
    return Polygon(metres[0], metres[1:]).buffer(0)


pavement = unary_union([polygon(p) for key in ["asphalt", "setts"] for p in streets[key]])
clearance = cathedral.distance(pavement)
assert clearance >= 1.3, f"Cathedral has only {clearance:.2f} m of road clearance"

# Sample the OSM centreline through the four arms and around the curved eastern
# side of the cathedral. These streets all disappeared inside the old exclusion zone.
junction = (-.394, 2.511)
arms = {
    "Bednarska": [(-.187, 2.091), (-.253, 2.236), (-.341, 2.409), junction],
    "Wyszyńskiego": [(-1.039, 2.156), (-.951, 2.203), (-.682, 2.351), junction],
    "Tumska": [junction, (-.107, 2.667), (.175, 2.823)],
    "Plac Kopernika": [junction, (-.57, 2.836), (-.667, 3.015),
                       (-.706, 3.155), (-.707, 3.229), (-.675, 3.577)],
}
for name, path in arms.items():
    route = LineString([(x * 116, z * 116) for x, z in path])
    assert pavement.covers(route), f"Broken road surface on {name}"
print(f"Verified four connected streets and {clearance:.2f} m of clearance to the cathedral.")
