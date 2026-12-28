// Ported from apps/server services/allotment.service.ts (fresher room allotment from a sheet).

type Student = Record<string, string>;

export const FIELD_ROLES = [
  "ignore",
  "rollNo",
  "name",
  "gender",
  "soe",
  "fatherName",
  "motherName",
  "program",
] as const;
export type FieldRole = (typeof FIELD_ROLES)[number];

type AllottedRoom = { capacity: number; students: Student[] };

/**
 * Role to header. The page sends header to role while apps/server read role to header, so every
 * sheet without role-named headers came back empty; accept both.
 */
export function toRoleMapping(
  mapping: Record<string, string>
): Partial<Record<FieldRole, string>> {
  const roles = new Set<string>(FIELD_ROLES);
  const values = Object.values(mapping);
  const headerToRole = values.length > 0 && values.every((v) => roles.has(v));
  const out: Partial<Record<FieldRole, string>> = {};
  for (const [key, value] of Object.entries(mapping)) {
    const [role, header] = headerToRole ? [value, key] : [key, value];
    if (roles.has(role)) out[role as FieldRole] = header;
  }
  return out;
}

export function allotRooms(
  students: Student[],
  roomDistribution: Record<string, number>,
  fieldMapping: Partial<Record<FieldRole, string>>,
  targetGender: string,
  soePriority = "Home State",
  extraFields: string[] = []
): AllottedRoom[] {
  const field = (s: Student, role: FieldRole) =>
    s[fieldMapping[role] ?? ""] ?? "";

  const filtered = students.filter(
    (s) => field(s, "gender").toLowerCase() === targetGender.toLowerCase()
  );
  if (filtered.length === 0) return [];

  const roomList: AllottedRoom[] = [];
  for (const [sizeStr, count] of Object.entries(roomDistribution)) {
    const size = Number.parseInt(sizeStr, 10);
    for (let i = 0; i < count; i++)
      roomList.push({ capacity: size, students: [] });
  }
  const totalRoomCount = roomList.length;
  const priority = soePriority.toLowerCase();

  const priorityStudents = filtered.filter(
    (s) => field(s, "soe").toLowerCase() === priority
  );
  const nonPriorityStudents = filtered.filter(
    (s) => field(s, "soe").toLowerCase() !== priority
  );

  // One priority student per room first, so every room has someone from the home state.
  let roomIndex = 0;
  let priorityIndex = 0;
  while (
    priorityIndex < priorityStudents.length &&
    roomIndex < totalRoomCount
  ) {
    const room = roomList[roomIndex];
    if (room.students.length < room.capacity) {
      room.students.push(priorityStudents[priorityIndex++]);
    }
    roomIndex++;
  }

  const remainingStudents = [
    ...priorityStudents.slice(priorityIndex),
    ...nonPriorityStudents,
  ].sort(() => Math.random() - 0.5);

  roomIndex = 0;
  for (const student of remainingStudents) {
    for (let attempts = 0; attempts < totalRoomCount; attempts++) {
      const room = roomList[roomIndex];
      roomIndex = (roomIndex + 1) % totalRoomCount;
      if (room.students.length < room.capacity) {
        room.students.push(student);
        break;
      }
    }
  }

  return roomList.map((room) => ({
    capacity: room.capacity,
    students: room.students.map((s) => ({
      name: field(s, "name"),
      rollNo: field(s, "rollNo"),
      soe: field(s, "soe"),
      gender: field(s, "gender"),
      ...Object.fromEntries(extraFields.map((key) => [key, s[key]])),
    })),
  }));
}
