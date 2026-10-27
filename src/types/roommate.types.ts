export interface RoommateListing {
  id: string;
  studentId: string;
  name: string;
  avatar?: string | null;
  university: string;
  campus: string;
  department: string;
  level: string;
  budgetMax: number;
  sleepSchedule: string;
  cleanliness: string;
  cookingHabits: string;
  bio: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoommateListingInput {
  university: string;
  department: string;
  level: string;
  budgetMax: number;
  sleepSchedule: string;
  cleanliness: string;
  cookingHabits: string;
  bio?: string;
}
