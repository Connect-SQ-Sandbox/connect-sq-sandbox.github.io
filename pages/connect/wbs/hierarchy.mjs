export const itemList = { epic: "epics", story: "stories", subtask: "subtasks", person: "people" };
const parentField = { story: "epicId", subtask: "storyId" };
const parentType = { story: "epic", subtask: "story" };
export const workDepth = { epic: 0, story: 1, subtask: 2 };

export function workRemovalIds(plan, kind, id) {
  const epics = new Set(kind === "epic" ? [id] : []);
  const stories = new Set(plan.stories
    .filter((story) => (kind === "story" && story.id === id) || epics.has(story.epicId))
    .map((story) => story.id));
  const subtasks = new Set(plan.subtasks
    .filter((task) => (kind === "subtask" && task.id === id) || stories.has(task.storyId))
    .map((task) => task.id));
  return { epics, stories, subtasks };
}

export function resolveDrop(plan, source, target, pointerRatio, previous) {
  const overDescendant = workDepth[target.kind] > workDepth[source.kind];
  while (workDepth[target.kind] > workDepth[source.kind]) {
    const child = plan[itemList[target.kind]].find((item) => item.id === target.id);
    if (!child) return null;
    target = { kind: parentType[target.kind], id: child[parentField[target.kind]] };
  }
  if (source.id === target.id && source.kind === target.kind) return null;
  if (source.kind === target.kind) {
    const peer = plan[itemList[source.kind]].find((item) => item.id === target.id);
    if (!peer) return null;
    const sameTarget = previous?.target.kind === target.kind && previous.target.id === target.id;
    // Keep the insertion line steady when the pointer is near the midpoint.
    const midpoint = sameTarget ? previous.position === "before" ? 0.6 : 0.4 : 0.5;
    return {
      target,
      parentId: peer[parentField[source.kind]],
      position: overDescendant || pointerRatio >= midpoint ? "after" : "before",
    };
  }
  if (target.kind === parentType[source.kind]) {
    return { target, parentId: target.id, position: "inside" };
  }
  return null;
}

export function moveItem(plan, source, drop) {
  const collection = itemList[source.kind];
  const items = plan[collection];
  const record = items.find((item) => item.id === source.id);
  if (!record || !drop) return plan;
  const field = parentField[source.kind];
  const remaining = items.filter((item) => item.id !== source.id);
  let index;
  if (drop.position === "inside") {
    index = remaining.length;
  } else {
    index = remaining.findIndex((item) => item.id === drop.target.id);
    if (index < 0) return plan;
    if (drop.position === "after") index++;
  }
  remaining.splice(index, 0, field ? { ...record, [field]: drop.parentId } : record);
  return { ...plan, [collection]: remaining };
}

export function siblingDrop(plan, source, direction) {
  const items = plan[itemList[source.kind]];
  const field = parentField[source.kind];
  const item = items.find((entry) => entry.id === source.id);
  const siblings = field ? items.filter((entry) => entry[field] === item?.[field]) : items;
  const peer = siblings[siblings.findIndex((entry) => entry.id === source.id) + direction];
  return peer ? resolveDrop(plan, source, { kind: source.kind, id: peer.id }, direction < 0 ? 0 : 1) : null;
}
