
import { supabase } from "../lib/supabase";

const BUCKET = "ex-review";

// Mengambil sort_order berikutnya agar tidak melebihi batas integer.
async function getNextSortOrder(table, filters = []) {
    let query = supabase
        .from(table)
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1);

    filters.forEach(({ column, value }) => {
        query = query.eq(column, value);
    });

    const { data, error } = await query.maybeSingle();

    if (error) throw error;

    const currentOrder = Number(data?.sort_order ?? 0);
    const nextOrder = currentOrder + 1;

    if (!Number.isSafeInteger(nextOrder) || nextOrder > 2147483647) {
        throw new Error(`sort_order pada tabel ${table} sudah mencapai batas integer.`);
    }

    return nextOrder;
}

export async function fetchExReviewData() {
    const [dropsRes, itemsRes, testimonialsRes, settingsRes] =
        await Promise.all([
            supabase
                .from("ex_review_drops")
                .select("*")
                .order("sort_order"),
            supabase
                .from("ex_review_items")
                .select("*")
                .order("sort_order"),
            supabase
                .from("ex_review_testimonials")
                .select("*")
                .order("sort_order"),
            supabase
                .from("ex_review_settings")
                .select("*")
                .eq("id", true)
                .maybeSingle(),
        ]);

    if (dropsRes.error) throw dropsRes.error;
    if (itemsRes.error) throw itemsRes.error;
    if (testimonialsRes.error) throw testimonialsRes.error;
    if (settingsRes.error) throw settingsRes.error;

    const itemsByDrop = new Map();

    (itemsRes.data || []).forEach((row) => {
        const item = {
            ...row,
            itemCode: row.item_code,
            usedFor: row.used_for,
            shopeePrice: row.shopee_price,
            whatsapp: row.whatsapp_url,
            shopee: row.shopee_url,
            reviewUrl: row.review_url,
            images: Array.isArray(row.images) ? row.images : [],
        };

        const list = itemsByDrop.get(row.drop_id) || [];
        list.push(item);
        itemsByDrop.set(row.drop_id, list);
    });

    const drops = (dropsRes.data || []).map((drop) => {
        const items = itemsByDrop.get(drop.id) || [];

        return {
            ...drop,
            date: drop.title,
            id: drop.id,
            items: items.map((item, itemIndex) => ({
                ...item,
                displayId:
                    item.item_code ||
                    String(itemIndex + 1).padStart(2, "0"),
            })),
            status: getExReviewDropStatus(items),
        };
    });

    const testimonials = (testimonialsRes.data || []).map((row) => ({
        ...row,
        productName: row.product_name,
        productImage: row.product_image_url,
        chatImage: row.chat_image_url,
    }));

    return {
        drops,
        testimonials,
        settings: settingsRes.data || { next_drop_at: null },
    };
}

export function getExReviewDropStatus(items = []) {
    if (items.some((item) => item.status === "AVAILABLE")) {
        return "AVAILABLE";
    }

    if (items.some((item) => item.status === "BOOKED")) {
        return "BOOKED";
    }

    return items.length ? "SOLD OUT" : "EMPTY";
}

export function slugifyExReview(value = "") {
    return value
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

// ========================================
// DROPS
// ========================================

export async function createExReviewDrop(title) {
    const sortOrder = await getNextSortOrder("ex_review_drops");

    const { data, error } = await supabase
        .from("ex_review_drops")
        .insert({
            title,
            sort_order: sortOrder,
        })
        .select()
        .single();

    if (error) throw error;

    return data;
}

export async function updateExReviewDrop(id, title) {
    const { data, error } = await supabase
        .from("ex_review_drops")
        .update({ title })
        .eq("id", id)
        .select()
        .single();

    if (error) throw error;

    return data;
}

export async function deleteExReviewDrop(id) {
    const { error } = await supabase
        .from("ex_review_drops")
        .delete()
        .eq("id", id);

    if (error) throw error;
}

// ========================================
// PRODUCTS
// ========================================

export async function saveExReviewItem(item) {
    const payload = {
        drop_id: item.drop_id,
        slug: item.slug || slugifyExReview(`${item.brand}-${item.name}`),
        item_code: item.item_code || null,
        brand: item.brand,
        name: item.name,
        category: item.category,
        type: item.type,
        status: item.status,
        used_for: item.used_for || null,
        price: item.price,
        shopee_price: item.shopee_price || null,
        condition: item.condition || null,
        included: Array.isArray(item.included) ? item.included : [],
        whatsapp_url: item.whatsapp_url || null,
        shopee_url: item.shopee_url || null,
        review_url: item.review_url || null,
        images: Array.isArray(item.images) ? item.images : [],
    };

    let query;

    if (item.id) {
        query = supabase
            .from("ex_review_items")
            .update(payload)
            .eq("id", item.id);
    } else {
        const sortOrder = await getNextSortOrder(
            "ex_review_items",
            [{ column: "drop_id", value: item.drop_id }],
        );

        query = supabase
            .from("ex_review_items")
            .insert({
                ...payload,
                sort_order: sortOrder,
            });
    }

    const { data, error } = await query.select().single();

    if (error) throw error;

    return data;
}

export async function deleteExReviewItem(item) {
    const paths = (item.images || [])
        .map(getStoragePath)
        .filter(Boolean);

    if (paths.length) {
        const { error: storageError } = await supabase.storage
            .from(BUCKET)
            .remove(paths);

        if (storageError) throw storageError;
    }

    const { error } = await supabase
        .from("ex_review_items")
        .delete()
        .eq("id", item.id);

    if (error) throw error;
}

// ========================================
// STORAGE
// ========================================

function getStoragePath(url) {
    if (!url) return null;

    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const index = url.indexOf(marker);

    if (index === -1) return null;

    return decodeURIComponent(url.slice(index + marker.length));
}

export async function uploadExReviewImage(file, folder = "products") {
    if (!file) return null;

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${folder}/${crypto.randomUUID()}-${safeName}`;

    const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
            cacheControl: "3600",
            upsert: false,
        });

    if (error) throw error;

    const { data } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

    return data.publicUrl;
}

export async function deleteExReviewImage(url) {
    const path = getStoragePath(url);

    if (!path) return;

    const { error } = await supabase.storage
        .from(BUCKET)
        .remove([path]);

    if (error) throw error;
}

// ========================================
// COUNTDOWN SETTINGS
// ========================================

export async function saveNextDropDate(value) {
    const { data, error } = await supabase
        .from("ex_review_settings")
        .upsert(
            {
                id: true,
                next_drop_at: value || null,
                updated_at: new Date().toISOString(),
            },
            { onConflict: "id" },
        )
        .select()
        .single();

    if (error) throw error;

    return data;
}

// ========================================
// TESTIMONIALS
// ========================================

export async function saveExReviewTestimonial(testimonial) {
    const payload = {
        product_name: testimonial.product_name?.trim() || "",
        quote: testimonial.quote?.trim() || "",
        alt: testimonial.alt?.trim() || "",
        product_image_url: testimonial.product_image_url || null,
        chat_image_url: testimonial.chat_image_url || null,
        updated_at: new Date().toISOString(),
    };

    let query;

    if (testimonial.id) {
        query = supabase
            .from("ex_review_testimonials")
            .update(payload)
            .eq("id", testimonial.id);
    } else {
        const sortOrder = await getNextSortOrder(
            "ex_review_testimonials",
        );

        query = supabase
            .from("ex_review_testimonials")
            .insert({
                ...payload,
                sort_order: sortOrder,
            });
    }

    const { data, error } = await query.select().single();

    if (error) throw error;

    return data;
}

export async function deleteExReviewTestimonial(testimonial) {
    const images = [
        testimonial.product_image_url,
        testimonial.chat_image_url,
    ].filter(Boolean);

    for (const image of images) {
        try {
            await deleteExReviewImage(image);
        } catch (error) {
            console.error(
                "Failed to delete testimonial image:",
                error,
            );
        }
    }

    const { error } = await supabase
        .from("ex_review_testimonials")
        .delete()
        .eq("id", testimonial.id);

    if (error) throw error;
}

export async function updateExReviewTestimonialOrder(items) {
    for (const item of items) {
        const { error } = await supabase
            .from("ex_review_testimonials")
            .update({
                sort_order: item.sort_order,
                updated_at: new Date().toISOString(),
            })
            .eq("id", item.id);

        if (error) throw error;
    }
}
