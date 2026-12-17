import type { DomainId } from "./policies"

type Station = { zone: string; image: string; wristImage?: string; item?: string }

const stations: Record<DomainId, Record<string, Station>> = {
  grocery_produce: {
    "REV-01": { zone: "Dairy Aisle", image: "/images/grocery-dairy.jpeg" },
    "REV-02": { zone: "Dry Goods Aisle", image: "/images/grocery-dry.jpeg" },
    "REV-03": { zone: "Produce Aisle", image: "/cam-overhead.jpg", wristImage: "/cam-wrist.jpg" },
    "REV-04": { zone: "Frozen Case", image: "/images/grocery-frozen.jpeg" },
  },
  laundry_garment: {
    "REV-01": { zone: "Station 01 · Towels", image: "/images/laundry-towels.jpeg", item: "Cotton towels" },
    "REV-02": { zone: "Station 02 · Linens", image: "/images/laundry-linens.jpeg", item: "Bed linens" },
    "REV-03": { zone: "Station 03 · T-Shirts", image: "/images/laundry-station.jpeg", item: "Cotton T-shirt" },
    "REV-04": { zone: "Station 04 · Trousers", image: "/images/laundry-pants.jpeg", item: "Trousers" },
  },
  retail_shelf: {
    "REV-01": { zone: "Shelf A1 · Beverages", image: "/images/retail-beverages.jpeg", item: "Bottled beverage" },
    "REV-02": { zone: "Shelf B2 · Personal Care", image: "/images/retail-care.jpeg", item: "Personal care product" },
    "REV-03": { zone: "Shelf C3 · Packaged Goods", image: "/images/retail-shelf.jpeg", item: "Packaged goods" },
    "REV-04": { zone: "Shelf D4 · Snacks", image: "/images/retail-snacks.jpeg", item: "Snack packet" },
  },
}

export function getStation(domain: DomainId, botId: string): Station | undefined {
  return stations[domain][botId]
}
