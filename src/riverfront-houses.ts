import { Group, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import housesUrl from './data/riverfront-houses.glb?url';

export async function createRiverfrontHouses(): Promise<Group> {
  const { scene } = await new GLTFLoader().loadAsync(housesUrl);
  scene.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return scene;
}
