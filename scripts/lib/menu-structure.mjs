/*
 * Canonical structure for the `main-menu-restructured` navigation menu.
 *
 * The header section (sections/header-group.json) references this menu
 * by handle. Both scripts/seed-to-dev-store.mjs and scripts/fix-navigation.mjs
 * use this single source of truth to populate the navbar via the Shopify
 * GraphQL Admin API.
 *
 * Every URL here must resolve to a collection or page that the seed
 * actually creates — see seed.json (collections, pages).
 */

export const MENU_HANDLE = 'main-menu-restructured';
export const MENU_TITLE = 'Main menu';

export const MENU_ITEMS = [
	{ title: 'Shop All', url: '/collections/all-products' },
	{
		title: 'Shop by Series',
		url: '/collections/knives',
		items: [
			{ title: 'Lan Series (B37)', url: '/collections/xinzuo-lan-series-knives' },
			{ title: 'Supreme Series (X02)', url: '/collections/hezhen-supreme-series-knives' },
			{ title: 'Mo Series (X06)', url: '/collections/xinzuo-mo-series-knives' },
			{ title: 'Retro Series (PM8S)', url: '/collections/hezhen-retro-series-knives' },
			{ title: 'Zhen Series (X05Z)', url: '/collections/zhen-x05z-series' },
			{ title: 'Zhen Series (PM8O)', url: '/collections/pm8o-zhen-series' },
			{ title: 'Zhen Series (PM8M)', url: '/collections/pm8m-zhen-series' },
			{ title: 'Elegant Series (B38L)', url: '/collections/b38l-elegant-series' },
			{ title: 'Yu Series (B13R)', url: '/collections/b13r-yu-series' },
			{ title: 'Yi Series (B27)', url: '/collections/b27-yi-series' },
			{ title: 'Master Series (B30)', url: '/collections/b30-master-series' },
			{ title: 'Pin Series (X020)', url: '/collections/x020-pin-series' },
			{ title: 'Ji Series (X08)', url: '/collections/x08-ji-series' },
		],
	},
	{
		title: 'Shop by Type',
		url: '/collections/kitchen-knives',
		items: [
			{ title: 'Chef Knives', url: '/collections/chef-knives' },
			{ title: 'Santoku Knives', url: '/collections/santoku-knives' },
			{ title: 'Nakiri Knives', url: '/collections/nakiri-knives' },
			{ title: 'Gyuto Knives', url: '/collections/gyuto-knives' },
			{ title: 'Bunka Knives', url: '/collections/bunka-knives' },
			{ title: 'Paring Knives', url: '/collections/paring-knives' },
			{ title: 'Bread Knives', url: '/collections/bread-knives' },
			{ title: 'Boning Knives', url: '/collections/boning-knives' },
			{ title: 'Slicing Knives', url: '/collections/slicing-knives' },
			{ title: 'Chinese Cleavers', url: '/collections/chinese-cleaver' },
			{ title: 'Cleavers', url: '/collections/cleavers' },
			{ title: 'Steak Knives', url: '/collections/steak-knives' },
			{ title: 'Utility Knives', url: '/collections/utility-knives' },
			{ title: 'Fillet Knives', url: '/collections/fillet-knives' },
		],
	},
	{
		title: 'Accessories',
		url: '/collections/accessories',
		items: [
			{ title: 'Whetstones', url: '/collections/whetstones' },
			{ title: 'Magnetic Holders', url: '/collections/magnetic-knife-holders' },
			{ title: 'Knife Stands', url: '/collections/knife-stands' },
			{ title: 'Chopping Boards', url: '/collections/chopping-boards' },
			{ title: 'Kitchen Scissors', url: '/collections/kitchen-scissors' },
			{ title: 'Carving Forks', url: '/collections/carving-forks' },
			{ title: 'Knife Roll Bags', url: '/collections/chef-knife-roll-bags' },
			{ title: 'Knife Guards', url: '/collections/knife-guards' },
			{ title: 'Sharpening Rods', url: '/collections/sharpening-rods' },
			{ title: 'Knife Sheaths', url: '/collections/knife-sheaths' },
		],
	},
	{
		title: 'Top Picks',
		url: '/collections/best-sellers',
		items: [
			{ title: 'Best Sellers', url: '/collections/best-sellers' },
			{ title: 'Starter Knives', url: '/collections/best-starter-knives' },
			{ title: 'BBQ Knives', url: '/collections/bbq-knives' },
			{ title: 'Gift Ideas', url: '/collections/gift-knives' },
			{ title: 'Under $100', url: '/collections/under-100' },
			{ title: 'Under $150', url: '/collections/under-150' },
			{ title: 'Under $200', url: '/collections/under-200' },
			{ title: 'Pro Chef Knives', url: '/collections/professional-chef-knives' },
		],
	},
	{ title: 'Knife Sets', url: '/collections/knife-sets' },
	{ title: 'Build a Bundle', url: '/pages/bundle-builder' },
	{ title: 'Reviews', url: '/pages/reviews' },
	{ title: 'Contact', url: '/pages/contact' },
];

export function toMenuItemInput(item) {
	const input = { title: item.title, type: 'HTTP', url: item.url };
	if (item.items?.length > 0) {
		input.items = item.items.map(toMenuItemInput);
	}
	return input;
}

export function countItems(items) {
	let count = 0;
	for (const item of items) {
		count += 1 + (item.items ? countItems(item.items) : 0);
	}
	return count;
}
