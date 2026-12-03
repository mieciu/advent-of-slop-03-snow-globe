"""Rebuild streets.json from the OSM XML bounding box documented in src/data/README.md.

Usage: python extract_streets.py map.osm src/data/streets.json  (requires Shapely 2)
"""
import json
import math
import sys
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

from shapely import LineString, Point, Polygon, unary_union

root = ET.parse(sys.argv[1]).getroot()


def tags(element):
    return {entry.get("k"): entry.get("v") for entry in element.findall("tag")}


def project(node):
    return ((float(node.get("lon")) - 19.0694) * 67550,
            (52.6637 - float(node.get("lat"))) * 111260)


nodes = {n.get("id"): (project(n), tags(n)) for n in root.findall("node")}
ways = {w.get("id"): w for w in root.findall("way")}


def coordinates(way):
    return [nodes[n.get("ref")][0] for n in way.findall("nd")]


def packed(xy):
    return [round(a * 1000 / 116) for a in xy]


def polygons(shape):
    if shape.is_empty:
        return []
    if shape.geom_type == "Polygon":
        return [shape]
    return [p for child in getattr(shape, "geoms", []) for p in polygons(child)]


def rings(shape):
    loops = []
    for ring in [shape.exterior, *shape.interiors]:
        points = []
        for point in ring.coords[:-1]:
            xy = packed(point)
            if not points or xy != points[-1]:
                points.append(xy)
        if points and points[0] == points[-1]:
            points.pop()
        if len(points) < 3:
            if not loops:
                return []
            continue
        loops.append(points)
    return loops


def surface_polygons(shape):
    visible = shape.intersection(disk).simplify(.11, preserve_topology=True)
    return [loops for p in polygons(visible) if p.area > .2 and (loops := rings(p))]


disk = Point(0, 0).buffer(580, quad_segs=64)
cathedral = Polygon(coordinates(ways["255301996"]))
bridge = LineString(coordinates(ways["29881680"]))
junction = Point(nodes["309764385"][0])
widths = {"primary": 7.5, "secondary": 7.2, "tertiary": 6.4, "residential": 5.4,
          "living_street": 4.8, "service": 3.3, "pedestrian": 4.2, "cycleway": 2.4,
          "footway": 1.65, "path": 1.2, "steps": 1.55, "track": 2.8}
# Separate 3D decks carry the two main-bridge sidewalks and Most Zakochanych.
deck_footways = {"168246988", "856018192", "245262514"}
# Short mapped driveways often end at the door node itself. Stop their pavement
# at the building face so the end cap cannot extend through the doorway.
doorways = []
for building in ways.values():
    if "building" not in tags(building):
        continue
    pts = coordinates(building)
    if len(pts) >= 4 and pts[0] == pts[-1]:
        fp = Polygon(pts).buffer(0)
        if fp.intersects(disk):
            doorways.append(fp)
building_walls = unary_union(doorways)
surfaces = defaultdict(list)
markings = []
lane_lines = []
crossings = set()
drives = {}
for way_id, way in ways.items():
    t = tags(way)
    kind = t.get("highway")
    if kind not in widths or way_id in deck_footways or way_id == "29881680":
        continue
    pts = coordinates(way)
    if len(pts) < 2:
        continue
    line = LineString(pts)
    if not line.intersects(disk):
        continue
    walking = kind in {"footway", "cycleway", "pedestrian", "path", "steps"}
    surface = "path" if walking else "setts" if t.get("surface") in {"sett", "cobblestone", "paving_stones"} else "asphalt"
    width = max(widths[kind], float(t.get("lanes", 0)) * 3.15)
    try:
        width = float(t.get("width", width))
    except ValueError:
        pass
    if t.get("area") == "yes" and line.is_ring:
        shape = Polygon(pts).buffer(0)
    else:
        shape = line.buffer(width / 2, quad_segs=3, join_style="round")
    if t.get("service") == "driveway" and not t.get("tunnel"):
        shape = shape.difference(building_walls)
    surfaces[surface].append(shape)
    if walking:
        continue
    drives[way_id] = shape
    if kind not in {"primary", "secondary", "tertiary", "living_street", "residential"}:
        continue
    if kind in {"primary", "secondary", "tertiary"} and line.distance(junction) < 160:
        lane_count = int(t.get("lanes", 2))
        for divider in range(1, lane_count):
            offset = width * (divider / lane_count - 0.5)
            guide = line.offset_curve(offset) if offset else line
            if guide.geom_type == "LineString":
                lane_lines.append(guide)
    for node in way.findall("nd"):
        nid = node.get("ref")
        pos, info = nodes[nid]
        if (nid in crossings or info.get("highway") != "crossing" or
                info.get("crossing") == "unmarked" or Point(pos).distance(junction) > 160):
            continue
        crossings.add(nid)
        distance = line.project(Point(pos))
        a = line.interpolate(max(0, distance - 1.5))
        b = line.interpolate(min(line.length, distance + 1.5))
        angle = math.atan2(b.y - a.y, b.x - a.x)
        markings.append([*packed(pos), round(angle, 4), round(width, 2)])
# The map's diameter tag is the mini-roundabout's 12 m traversable junction.
# The separate painted centre stays small enough for vehicles to pass on each arm.
surfaces["asphalt"].append(junction.buffer(6, quad_segs=16))

# Keep the connected pavement visible up to the abutments and through all intersections.
# Footways and setts remain legible where they meet asphalt.
asphalt = unary_union(surfaces["asphalt"])
# Round the inside kerb corners at the junction, where each mouth opens into the next.
fillet = asphalt.buffer(3.2, quad_segs=8).buffer(-3.2, quad_segs=8)
asphalt = asphalt.union(fillet.intersection(junction.buffer(15)))
setts = unary_union(surfaces["setts"]).difference(asphalt.buffer(-.25))
paths = unary_union(surfaces["path"]).difference(asphalt.union(setts)).difference(cathedral)
junction_roads = ["168246997", "991548956", "243674122", "31170834"]
for way in junction_roads:
    assert drives[way].intersects(junction) and drives[way].disjoint(cathedral), way
assert drives["168246997"].intersects(Point(bridge.coords[-1]))
assert drives["991548956"].intersects(drives["174318399"])

out = {"asphalt": surface_polygons(asphalt), "setts": surface_polygons(setts),
       "paths": surface_polygons(paths), "crossings": markings, "junction": packed(junction.coords[0])}
out["aprons"] = []
for road_id, abutment in [("168246997", bridge.coords[-1]), ("169043057", bridge.coords[0])]:
    pts = coordinates(ways[road_id])
    if Point(pts[-1]).distance(Point(abutment)) < Point(pts[0]).distance(Point(abutment)):
        pts.reverse()
    line = LineString(pts)
    # Only blend the final 19 m of the approach into the existing, wider display model.
    out["aprons"].append([packed(abutment), packed(line.interpolate(19).coords[0])])
# Keep markings out of the junction, pedestrian crossings and raised bridge aprons.
keep_clear = unary_union([junction.buffer(7.5)] +
    [Point(nodes[n][0]).buffer(3.2) for n in crossings] +
    [Point(bridge.coords[0]).buffer(19), Point(bridge.coords[-1]).buffer(19)])
dashes = []
for line in lane_lines:
    for m in range(1, int(line.length), 7):
        a = line.interpolate(m)
        b = line.interpolate(min(m + 3, line.length))
        segment = LineString([a, b])
        if segment.length > 1 and disk.covers(segment) and segment.disjoint(keep_clear):
            dashes.append([packed(a.coords[0]), packed(b.coords[0])])
out["dashes"] = dashes
Path(sys.argv[2]).write_text(json.dumps(out, separators=(",", ":")) + "\n")
print("Junction-to-road continuity verified on four arms. Cathedral-to-carriageway clearance (metres):")
for id in junction_roads:
    print(tags(ways[id]).get("name"), round(drives[id].distance(cathedral), 1))
