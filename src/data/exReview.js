
import { getExReviewImages } from "../assets/ex-review";

const createSlug = (brand, name) =>
    `${brand} ${name}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

const getDropStatus = (items) => {
    const availableCount = items.filter(
        (item) => item.status === "AVAILABLE",
    ).length;

    const bookedCount = items.filter(
        (item) => item.status === "BOOKED",
    ).length;

    const soldCount = items.filter(
        (item) => item.status === "SOLD OUT",
    ).length;

    if (availableCount > 0) {
        return "AVAILABLE";
    }

    if (bookedCount > 0) {
        return "BOOKED";
    }

    if (soldCount === items.length) {
        return "SOLD OUT";
    }

    return "AVAILABLE";
};

const rawDrops = [
    {
        date: "OCT 2026",
        items: [
            {
                brand: "FURYCUBE",
                name: "M68 HE - Custom",
                category: "RAPID TRIGGER KEYBOARD",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp375.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box, Keycaps WOB, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbqMgrsE/",
            },
            {
                brand: "AJAZZ",
                name: "AJ139 V2 MC",
                category: "WIRELESS MOUSE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp250.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box, Charging Dock, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbqMG4BM/",
            },
            {
                brand: "OXIMUS",
                name: "ZDP1118",
                category: "BRACKET MONITOR",
                type: "PERSONAL",
                status: "SOLD OUT",
                usedFor: "Used for 1 years",
                price: "Rp150.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbqMusoQ/",
            },
            {
                brand: "FANTECH",
                name: "Leviousa Aura MCX04",
                category: "MICROPHONE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp350.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbqrNR7u/",
            },
            {
                brand: "AULA",
                name: "F75 Pro",
                category: "MECHANICAL KEYBOARD",
                type: "PERSONAL",
                status: "SOLD OUT",
                usedFor: "Used for 1 years",
                price: "Rp550.000",
                shopeePrice: "BY REQUEST",
                condition: "8,5/10",
                included: "Original box, Accessories (no Keycap Puller)",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "",
            },
            {
                brand: "PRESSPLAY",
                name: "SPIRIT",
                category: "WIRELESS MOUSE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp175.000",
                shopeePrice: "BY REQUEST",
                condition: "8.5/10",
                included: "Original box, Charging Dock, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbtDPDL3/",
            },
            {
                brand: "EMEET",
                name: "C100 - 1080p",
                category: "WEBCAM",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "175.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbtD45ev/",
            },
            {
                brand: "GALATIX",
                name: "YATAGARASU",
                category: "MOUSEPAD",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp100.000",
                shopeePrice: "BY REQUEST",
                condition: "8/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbqrhueN/",
            },
            {
                brand: "FANTECH",
                name: "ATOM HE68",
                category: "RAPID TRIGGER KEYBOARD",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp325.000",
                shopeePrice: "BY REQUEST",
                condition: "8,5/10",
                included: "Original box, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbtDsGAy/",
            },
            {
                brand: "KEYCHRON",
                name: "BM24",
                category: "WIRELESS MOUSE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp275.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "https://vt.tiktok.com/ZSbtD4JWM/",
            },
            {
                brand: "MAONO",
                name: "PD100X",
                category: "MICROPHONE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp400.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "",
            },
            {
                brand: "RECCAM",
                name: "NB10",
                category: "BRACKET MICROPHONE",
                type: "PERSONAL",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp200.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "",
            },
            {
                brand: "FURYCUBE",
                name: "F1 Pro",
                category: "WIRELESS MOUSE",
                type: "EX-REVIEW",
                status: "SOLD OUT",
                usedFor: "Used for review",
                price: "Rp220.000",
                shopeePrice: "BY REQUEST",
                condition: "9/10",
                included: "Original box, Charging Dock, Accessories",
                whatsapp: "https://wa.me/+6285179583850",
                shopee: "",
                reviewUrl: "",
            },
        ],
    },
];

export const exReviewDrops = rawDrops.map((drop, dropIndex) => {
    const items = drop.items.map((item, itemIndex) => {
        const slug = createSlug(item.brand, item.name);

        return {
            ...item,
            id: String(itemIndex + 1).padStart(2, "0"),
            slug,
            images: getExReviewImages(slug),
        };
    });

    return {
        ...drop,
        id: String(dropIndex + 1).padStart(3, "0"),
        status: getDropStatus(items),
        items,
    };
});