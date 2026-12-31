/** The same menu at other prices (AC, non-AC, parcel ...). An item a list does not mention costs its normal price. */
export interface PriceList { id: number; name: string; created_at: string }
export interface PriceLists { lists: PriceList[]; parcel_list: number | null }
/** A price the list changes; variant_id 0 = the item itself, otherwise one of its portions. */
export interface ListedPrice { menu_item_id: number; variant_id: number; price: number }
/** price null = take the change away (the item costs its normal price again). */
export interface PriceChange { menu_item_id: number; variant_id: number; price: number | null }
/** An add-on price the list changes; price null = take the change away (the add-on costs its normal price again). */
export interface ListedAddonPrice { addon_id: number; price: number }
export interface AddonPriceChange { addon_id: number; price: number | null }
