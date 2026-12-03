import { Group, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import churchUrl from './data/st-john.glb?url';

/** Centroid of GUGiK ground surface ID-0464-2EE13F53-5C6D-10BF-E053-CA2BA8C063B3. */
export async function createStJohn(): Promise<Group> {
  const { scene } = await new GLTFLoader().loadAsync(churchUrl);
  scene.name = 'st-john';
  scene.position.set(230.2701673405701 / 116, 0, 297.63307748091694 / 116);
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return scene;
}
