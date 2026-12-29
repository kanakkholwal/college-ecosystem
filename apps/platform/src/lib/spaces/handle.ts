const ADJECTIVES = [
  "Quiet", "Sleepy", "Brave", "Curious", "Gentle", "Lucky", "Witty", "Calm",
  "Swift", "Shy", "Bold", "Clever", "Cosy", "Dreamy", "Eager", "Fuzzy",
  "Giddy", "Humble", "Jolly", "Keen", "Lively", "Mellow", "Nimble", "Plucky",
  "Rusty", "Sunny", "Tidy", "Velvet", "Wandering", "Zesty", "Misty", "Silent",
];
const ANIMALS = [
  "Otter", "Panda", "Falcon", "Koala", "Lynx", "Heron", "Badger", "Gecko",
  "Yak", "Marmot", "Ibex", "Owl", "Sparrow", "Turtle", "Fox", "Hare",
  "Moose", "Llama", "Raven", "Seal", "Quokka", "Pangolin", "Crane", "Bison",
  "Wombat", "Squirrel", "Magpie", "Leopard", "Dolphin", "Tapir", "Finch", "Mole",
];

/**
 * Per-thread anonymous name: the same person keeps one handle inside a thread (so replies read as
 * a conversation and the original poster is recognisable) and gets a different one in every other.
 */
export async function threadHandle(postId: string, userId: string): Promise<string> {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${postId}:${userId}`))
  );
  return `${ADJECTIVES[bytes[0] % ADJECTIVES.length]} ${ANIMALS[bytes[1] % ANIMALS.length]}`;
}
