import type { Lodge } from "@/types/lodge.types";
import type { ImageSource } from "expo-image";

// Illustrative development previews only. Never seed these into the database.
export const explorePreviewImages: Record<string, ImageSource> = {
  "demo-courtyard": require("../../assets/img/Dee.jpg"),
  "demo-cedar": require("../../assets/img/alphaomega.jpg"),
  "demo-nook": require("../../assets/img/mozart.jpg"),
  "demo-terrace": require("../../assets/img/nulge.jpg"),
};

const samples = [
  {
    id: "demo-courtyard",
    title: "Your own quiet corner",
    building: "Courtyard Lodge",
    category: "self_contained",
    area: "gidankwano",
    rent: 320000,
    rooms: 1,
    amenities: ["Toilet", "Kitchen", "Borehole", "Fencing"],
    verified: true,
  },
  {
    id: "demo-cedar",
    title: "Room to make yourself at home",
    building: "Cedar Court",
    category: "one_bedroom_flat",
    area: "gidanpainti",
    rent: 450000,
    rooms: 1,
    amenities: [
      "Kitchen",
      "Prepaid Meter",
      "Wardrobe",
      "Security Guard / Gateman",
    ],
    verified: true,
  },
  {
    id: "demo-nook",
    title: "A simple space. A fresh start.",
    building: "The Nook",
    category: "single_room_shared",
    area: "bosso_front",
    rent: 180000,
    rooms: 1,
    amenities: ["Toilet", "Borehole", "Electricity"],
    verified: false,
  },
  {
    id: "demo-terrace",
    title: "A little more room for life",
    building: "Terrace Lodge",
    category: "two_bedroom_flat",
    area: "dama",
    rent: 620000,
    rooms: 2,
    amenities: ["Kitchen", "Fencing", "Borehole", "Parking Space"],
    verified: true,
  },
];

export const explorePreviewLodges: Lodge[] = samples.map((sample, index) => ({
  id: sample.id,
  title: sample.title,
  category: sample.category,
  rent: sample.rent,
  description:
    "An illustrative listing for exploring the new card design. Names, prices, amenities and locations are sample data; photos are from existing project assets. This home cannot be booked.",
  landlordId: "demo-host",
  landlord: {
    id: "demo-host",
    fullName: "Sample host",
    email: "",
    phone: "",
    isVerified: sample.verified,
    kycStatus: sample.verified ? "approved" : "pending",
  },
  building: {
    id: sample.id + "-building",
    name: sample.building,
    city: "Minna",
    state: "Niger",
    university: "futminna",
    campusArea: sample.area,
    address: null,
    latitude: null,
    longitude: null,
  },
  address: "",
  city: "Minna",
  state: "Niger",
  university: "futminna",
  campusArea: sample.area,
  latitude: null,
  longitude: null,
  numberOfRooms: sample.rooms,
  capacity: sample.rooms * 2,
  amenities: sample.amenities.map((name, i) => ({
    id: `${sample.id}-amenity-${i}`,
    name,
  })),
  images: [],
  status: "available",
  saved: false,
  createdAt: `2026-11-${16 - index}T09:00:00.000Z`,
  updatedAt: "2026-11-16T09:00:00.000Z",
}));
