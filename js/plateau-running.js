import { AnimationMixer, LoopOnce, Quaternion, Vector3 } from "three";

// Widen the running foot sweep while keeping the original sole angle and
// ankle height. Solve each leg with its existing bone lengths and knee plane.
export function lengthenRunningStride(model,clip,heading,reach) {
  const targets=[];
  for (const side of ["Left","Right"]) {
    const joints=["UpLeg","Leg","Foot"].map(part=>{
      const suffix=side+part;
      const track=clip.tracks.find(item=>item.name.endsWith(suffix+".quaternion"));
      const bone=model.getObjectByName(track.name.slice(0,-".quaternion".length));
      return {bone,track,values:new Float32Array(track.values.length)};
    });
    targets.push(joints);
  }
  const forward=new Vector3(Math.sin(heading),0,Math.cos(heading));
  const mixer=new AnimationMixer(model);
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();

  const samples=targets[0][0].track.times;
  for (let i=0;i<samples.length;i++) {
    mixer.setTime(samples[i]);
    model.updateMatrixWorld(true);
    for (const [upper,lower,end] of targets) {
      const hip=upper.bone.getWorldPosition(new Vector3());
      const knee=lower.bone.getWorldPosition(new Vector3());
      const ankle=end.bone.getWorldPosition(new Vector3());
      const thighVector=knee.clone().sub(hip);
      const shinVector=ankle.clone().sub(knee);
      const gap=ankle.clone().sub(hip);
      gap.addScaledVector(forward,(reach-1)*gap.dot(forward));
      const axis=gap.clone().normalize();
      const a=thighVector.length(), b=shinVector.length();
      const distance=Math.min(gap.length(),(a+b)*.997);
      const along=(a*a-b*b+distance*distance)/(2*distance);
      const bend=thighVector.clone().addScaledVector(axis,-thighVector.dot(axis)).normalize();
      const newThigh=axis.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
      const newShin=axis.multiplyScalar(distance).sub(newThigh);
      const thighRotation=new Quaternion().setFromUnitVectors(thighVector.normalize(),newThigh.normalize())
        .multiply(upper.bone.getWorldQuaternion(new Quaternion()));
      const shinRotation=new Quaternion().setFromUnitVectors(shinVector.normalize(),newShin.normalize())
        .multiply(lower.bone.getWorldQuaternion(new Quaternion()));
      const footRotation=end.bone.getWorldQuaternion(new Quaternion());
      upper.bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(thighRotation).toArray(upper.values,i*4);
      thighRotation.invert().multiply(shinRotation).toArray(lower.values,i*4);
      shinRotation.invert().multiply(footRotation).toArray(end.values,i*4);
    }
  }
  mixer.stopAllAction();
  for (const joints of targets) {
    for (const {track,values} of joints) track.values.set(values);
  }
}
