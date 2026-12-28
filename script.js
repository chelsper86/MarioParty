let moveDice = document.querySelectorAll(".dice-wrapper");
const itemSlots = Array.from(document.querySelectorAll('.item-slot'));
let totalMoves = 0;
let minigameWins = 0;
// Lifetime acquisitions for the current game, even after items are used or discarded.
let itemsGained = 0;
let peakCoins = 0;
let coinsGained = 0;
let coinsLost = 0;
// Manual correction added to the real item and lucky space counts in Stats.
let itemSpacesAdjustment = 0;
// Baseline for counting gains and losses from both game effects and manual counter changes.
let lastCoinBalance = 0;
let lastMovementRoll = null;
// Skipper state: null means inactive, 0 means armed, and a positive number is the first roll.
let skipperFirstRoll = null;
// Store counts so multiple mushrooms can contribute to the next movement roll.
let pendingMushrooms = { red: 0, gold: 0 };
let selectedAbility = null;
let rollType = 'move'; // Default roll type
let selectedSpace = null;
let blueSpacesCount = 0;
let redSpacesCount = 0;
let eventSpacesCount = 0;
let luckySpacesCount = 0;
let itemSpacesCount = 0;
let bowserSpacesCount = 0;
let gameguySpacesCount = 0;
let battleSpacesCount = 0;
let bankSpacesCount = 0;
let chanceSpacesCount = 0;
const MAX_TURNS = 10;
const FINAL_TURNS = 5;
const MAX_COINS = 999;
const COIN_ICON = 'images/coin.svg';
const RED_COIN_ICON = 'images/redCoin.svg';
const BOO_BELL_GHOST_IMAGE = 'images/boo_blank.png';
let currentTurn = 0;
// Locks movement from the start of a roll through the end of its landing effect.
let movementPending = false;
// The roll is complete and the player can handle pass-by actions before selecting a space.
let awaitingLanding = false;
const movementDiceTypes = new Set(['move', 'mini', 'cursed']);
const chooseLandingButton = document.getElementById('choose-landing-space');
const landingButtonImage = chooseLandingButton.querySelector('img');
const landingButtonImages = Array.from(
    document.querySelectorAll('#spaceModal .space-option'),
    option => option.src
);
// Runs the landing icon slideshow only while there is a space to select.
let landingButtonTimer;
const buyStarOnRouteButton = document.getElementById('buy-star-on-route');

// Keep the pending landing controls and the dice thumbnail layout in sync.
function setAwaitingLanding(waiting) {
    awaitingLanding = waiting;
    chooseLandingButton.hidden = !waiting;
    clearInterval(landingButtonTimer);
    if (waiting && landingButtonImages.length) {
        let imageIndex = 0;
        landingButtonImage.src = landingButtonImages[imageIndex];
        if (landingButtonImages.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            landingButtonTimer = setInterval(() => {
                imageIndex = (imageIndex + 1) % landingButtonImages.length;
                landingButtonImage.src = landingButtonImages[imageIndex];
            }, 1000);
        }
    }
    buyStarOnRouteButton.hidden = !waiting;
    displayDiceThumbnailImages(getCurrentDiceImages());
}
let activePlayers = [];

const chancePlayers = {
    mario: { name: "Mario", image: "images/mario_char_select.png" },
    boo: { name: "Boo", image: "images/boo_char_select.png" },
    yoshi: { name: "Yoshi", image: "images/yoshi_char_select.png" },
    drybones: { name: "Dry Bones", image: "images/drybones_char_select.png" },
    bobomb: { name: "Bob-omb", image: "images/bobomb_char_select.png" },
    peach: { name: "Peach", image: "images/peach_char_select.png" },
    rosalina: { name: "Rosalina", image: "images/rosalina_char_select.png" },
    koopa: { name: "Koopa", image: "images/koopa_char_select.png" },
    cattoad: { name: "Cat Toad", image: "images/cat_toad_char_select.png" },
    toad: { name: "Toad", image: "images/toad_char_select.png" },
    dk: { name: "DK", image: "images/dk_char_select.png" },
    bowser: { name: "Bowser", image: "images/bowser_char_select.png" },
    daisy: { name: "Daisy", image: "images/daisy_char_select.png" },
};

const STORAGE_KEY = 'board_game_tracker_v1';

/*************************************************
 * LOCAL STORAGE PERSISTENCE (GAME STATE)
 *************************************************/
function setSlotItem(slot, item) {
    slot.dataset.item = item;
    slot.querySelector('img').src = itemImages[item];
    slot.setAttribute('aria-label', `Item slot ${slot.dataset.slotNumber}: ${item === 'Item' ? 'empty' : item}`);
}

// Record any change in the live coin balance before writing the game snapshot.
function saveState() {
    const coinValue = document.getElementById('coin_drop_down')?.value ?? null;
    if (coinValue !== null) {
        const balance = Number(coinValue);
        const change = balance - lastCoinBalance;
        coinsGained += Math.max(0, change);
        coinsLost += Math.max(0, -change);
        lastCoinBalance = balance;
        peakCoins = Math.max(peakCoins, balance);
    }
    const state = {
        // counts
        blueSpacesCount,
        redSpacesCount,
        eventSpacesCount,
        luckySpacesCount,
        itemSpacesCount,
        bowserSpacesCount,
        gameguySpacesCount,
        battleSpacesCount,
        bankSpacesCount,
        chanceSpacesCount,

        // other game state
        selectedSpace,
        currentTurn,
        totalMoves,
        minigameWins,
        itemsGained,
        peakCoins,
        coinsGained,
        coinsLost,
        itemSpacesAdjustment,
        lastMovementRoll,
        skipperFirstRoll,
        awaitingLanding,
        pendingMushrooms,
        selectedAbility,
        activePlayers,
        items: itemSlots.map(slot => slot.dataset.item),

        // dropdowns (guarded if elements not present yet)
        turnValue: document.getElementById('turn_drop_down')?.value ?? null,
        starValue: document.getElementById('star_drop_down')?.value ?? null,
        coinValue,
    };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error('saveState failed:', e);
    }
}

// Restore the snapshot and supply defaults for fields older saves may not have.
function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
        const state = JSON.parse(raw);

        blueSpacesCount   = state.blueSpacesCount   ?? 0;
        redSpacesCount    = state.redSpacesCount    ?? 0;
        eventSpacesCount  = state.eventSpacesCount  ?? 0;
        luckySpacesCount  = state.luckySpacesCount  ?? 0;
        itemSpacesCount   = state.itemSpacesCount   ?? 0;
        bowserSpacesCount = state.bowserSpacesCount ?? 0;
        gameguySpacesCount= state.gameguySpacesCount?? 0;
        battleSpacesCount = state.battleSpacesCount ?? 0;
        bankSpacesCount   = state.bankSpacesCount   ?? 0;
        chanceSpacesCount = state.chanceSpacesCount ?? 0;

        selectedSpace = state.selectedSpace === 'boo' ? null : state.selectedSpace ?? null;
        currentTurn = Math.min(MAX_TURNS, Number(state.turnValue ?? state.currentTurn) || 0);
        totalMoves    = state.totalMoves    ?? 0;
        minigameWins = state.minigameWins ?? 0;
        lastMovementRoll = state.lastMovementRoll ?? null;
        const savedSkipperRoll = state.skipperFirstRoll;
        skipperFirstRoll = currentTurn <= MAX_TURNS - 2
            && Number.isSafeInteger(savedSkipperRoll) && savedSkipperRoll >= 0 ? savedSkipperRoll : null;
        renderSkipperStatus();
        const savedBonus = state.pendingMovementBonus;
        const legacyBonus = Number.isSafeInteger(savedBonus) && savedBonus > 0 ? savedBonus : 0;
        pendingMushrooms = { red: Math.floor(legacyBonus / 5) % 2, gold: Math.floor(legacyBonus / 10) };
        for (const color of ['red', 'gold']) {
            const count = state.pendingMushrooms?.[color];
            if (Number.isSafeInteger(count) && count >= 0) pendingMushrooms[color] = count;
        }
        renderMovementBonus();

        // restore dropdown values if present
        const turnDropdown = document.getElementById('turn_drop_down');
        const starDropdown = document.getElementById('star_drop_down');
        const coinDropdown = document.getElementById('coin_drop_down');

        if (turnDropdown) turnDropdown.value = String(currentTurn);
        if (starDropdown && state.starValue != null) setCounterValue(starDropdown, state.starValue);
        if (coinDropdown && state.coinValue != null) setCounterValue(coinDropdown, state.coinValue);

        const savedItems = Array.isArray(state.items) ? state.items : [];
        itemSlots.forEach((slot, index) => {
            const item = savedItems[index];
            setSlotItem(slot, Object.hasOwn(itemImages, item) ? item : 'Item');
        });

        itemsGained = state.itemsGained ?? itemSlots.filter(slot => slot.dataset.item !== 'Item').length;
        lastCoinBalance = Number(coinDropdown?.value) || 0;
        peakCoins = Math.max(state.peakCoins ?? 0, lastCoinBalance);
        coinsGained = state.coinsGained ?? 0;
        coinsLost = state.coinsLost ?? 0;
        itemSpacesAdjustment = state.itemSpacesAdjustment ?? 0;
        selectedAbility = Object.hasOwn(abilities, state.selectedAbility) ? state.selectedAbility : null;
        activePlayers = Array.isArray(state.activePlayers)
            ? [...new Set(state.activePlayers.filter(id => Object.hasOwn(chancePlayers, id)))]
            : [];
        renderAbilitySlot();

        // refresh UI
        updateStatsOnPage();
        displayTotalMoves();
        renderSelectedSpaceImage();
        renderLastMovementRoll();
        if (state.awaitingLanding === true && Number.isSafeInteger(lastMovementRoll?.value) && lastMovementRoll.value > 0) {
            const value = lastMovementRoll.value;
            movementPending = true;
            setAwaitingLanding(true);
            const die = document.getElementById('die-0');
            die.dataset.value = value;
            die.src = moveDiceImages[value] ?? extendedDiceImages[value - 11] ?? movementNumberImage(String(value), true);
        }
    } catch (e) {
        console.error('loadState failed (clearing saved state):', e);
        localStorage.removeItem(STORAGE_KEY);
    }
}

function resetGameState() {
    movementPending = false;
    setAwaitingLanding(false);
    landingSpaceModal.style.display = 'none';
    delete document.getElementById('die-0').dataset.value;
    blueSpacesCount = redSpacesCount = eventSpacesCount = luckySpacesCount = itemSpacesCount = 0;
    bowserSpacesCount = gameguySpacesCount = battleSpacesCount = 0;
    bankSpacesCount = chanceSpacesCount = 0;
    selectedSpace = null;
    currentTurn = 0;
    totalMoves = 0;
    minigameWins = itemsGained = peakCoins = coinsGained = coinsLost = lastCoinBalance = 0;
    itemSpacesAdjustment = 0;
    lastMovementRoll = null;
    skipperFirstRoll = null;
    renderSkipperStatus();
    pendingMushrooms = { red: 0, gold: 0 };
    renderMovementBonus();
    selectedAbility = null;
    activePlayers = [];
    renderAbilitySlot();

    // reset UI
    displayTotalMoves();
    clearSelectedSpaceImage();
    itemSlots.forEach(slot => setSlotItem(slot, 'Item'));
    renderLastMovementRoll();

    // reset dropdowns (optional defaults)
    const turnDropdown = document.getElementById('turn_drop_down');
    const starDropdown = document.getElementById('star_drop_down');
    const coinDropdown = document.getElementById('coin_drop_down');
    if (turnDropdown) turnDropdown.value = '0';
    if (starDropdown) starDropdown.value = '0';
    if (coinDropdown) coinDropdown.value = '0';
    updateStatsOnPage();
    setRollType('move');

    localStorage.removeItem(STORAGE_KEY);
}

function renderSelectedSpaceImage() {
    if (!selectedSpace) return;
    const container = document.getElementById('selected-space-container');
    if (!container) return;
    container.innerHTML = '';
    const img = document.createElement('img');
    img.src = `images/spaces/spaces_${selectedSpace}.png`;
    img.alt = `${selectedSpace} Space`;
    container.appendChild(img);
}

function clearSelectedSpaceImage() {
    const container = document.getElementById('selected-space-container');
    if (container) container.innerHTML = '';
}


let moveDiceImages = [
"images/dice/dice_00.png",
"images/dice/dice_01.png",
"images/dice/dice_02.png",
"images/dice/dice_03.png",
"images/dice/dice_04.png",
"images/dice/dice_05.png",
"images/dice/dice_06.png",
"images/dice/dice_07.png",
"images/dice/dice_08.png",
"images/dice/dice_09.png",
"images/dice/dice_10.png"];

const extendedDiceImages = Array.from({ length: 10 }, (_, index) => `images/dice/dice_${index + 11}.png`);
const movementBadgeImages = [null, ...[...moveDiceImages.slice(1), ...extendedDiceImages].map(
    path => path.replace('images/dice/', 'images/dice/numbers/')
)];

// Define item images for each item
const itemImages = {
    'Item': 'images/items/item_box_alt.png',
    'Red Mushroom': 'images/items/mushroom_red.png',
    'Gold Mushroom': 'images/items/mushroom_gold.png',
    'Poison Mushroom': 'images/items/mushroom_poison.png',
    'Reverse Mushroom': 'images/items/mushroom_reverse.png',
    'Mini Mushroom': 'images/items/mushroom_mini.png',
    'Custom Mushroom': 'images/items/mushroom_custom.png',
    'Genie Lamp': 'images/items/lamp_genie.png',
    'Blue Lamp': 'images/items/lamp_blue.png',
    'Key': 'images/items/key.png',
    'Boo Bell': 'images/items/boo_bell.png',
    'Boo Spray': 'images/items/boo_spray.png',
    'Dueling Glove': 'images/items/dueling_glove.png',
    'Plunder Chest': 'images/items/plunder_chest.png',
    'Warp Block': 'images/items/warp_block.png',
    'Koopa Card': 'images/items/koopa_card.png',
    'Item Bag': 'images/items/item_bag.png',
    'Lucky Charm': 'images/items/lucky_charm.png'
    // Add more items and image paths as needed
};

// Add default image sources for each roll type
const defaultImages = {
    'move': 'images/dice/dice_move_default.png',
    'character': 'images/dice/dice_character_default.png',
    'lucky': 'images/dice/dice_lucky_default.png',
    'cursed': 'images/dice/dice_cursed_default.png',
    'bowser': 'images/dice/dice_bowser_default.png',
    'bowserFury': 'images/dice/dice_bowser_fury_default.png',
    'toadShop': 'images/dice/dice_shop_toad_default.png',
    'bowserShop': 'images/dice/dice_shop_bowser_default.png',
    'block': 'images/dice/dice_block_default.png',
    'mini': 'images/dice/dice_mini_default.png',
    'battle': 'images/dice/dice_battle_default.png',
    'chance': 'images/dice/dice_chance_default.png',
};

let diceLucky = [
    'Red Mushroom',
    'Gold Mushroom',
    'Mini Mushroom',
    'Custom Mushroom',
    'Genie Lamp',
    'Key',
    'Dueling Glove',
    'Warp Block',
    'Five Coin',
    'Ten Coin',
    'Fifteen Coin',
    'Twenty Coin',
];

const luckyCoinAmounts = {
    'Five Coin': 5,
    'Ten Coin': 10,
    'Fifteen Coin': 15,
    'Twenty Coin': 20
};

let diceLuckySpaceImages = {
    'Red Mushroom': 'images/dice/dice_lucky_mushroom_red.png',
    'Gold Mushroom': 'images/dice/dice_lucky_mushroom_gold.png',
    'Mini Mushroom': 'images/dice/dice_lucky_mushroom_mini.png',
    'Custom Mushroom': 'images/dice/dice_lucky_mushroom_custom.png',
    'Genie Lamp': 'images/dice/dice_lucky_lamp_genie.png',
    'Key': 'images/dice/dice_lucky_key.png',
    'Dueling Glove': 'images/dice/dice_lucky_dueling_glove.png',
    'Warp Block': 'images/dice/dice_lucky_warp_block.png',
    'Five Coin': 'images/dice/dice_lucky_five.png',
    'Ten Coin': 'images/dice/dice_lucky_ten.png',
    'Fifteen Coin': 'images/dice/dice_lucky_fifteen.png',
    'Twenty Coin': 'images/dice/dice_lucky_twenty.png',
};

let characterDiceImages = {
    // If you update this, you also must update the rollCharacter()
    'boo': "images/dice/dice_character_boo.png",
    'peach': "images/dice/dice_character_peach.png",
    'yoshi': "images/dice/dice_character_yoshi.png",
    //'drybones': "images/dice/dice_character_dry_bones.png",
    'bobomb': "images/dice/dice_character_bobomb.png",
    'rosalina': "images/dice/dice_character_rosalina.png",
    //'cattoad': "images/dice/dice_character_cat_toad.png",
};

let toadShopDice = [
    'Gold Mushroom',
    'Red Mushroom',
    'Reverse Mushroom',
    'Warp Block',
    'Genie Lamp',
    'Key',
]
let diceToadShopImages = {
    'Gold Mushroom': "images/dice/dice_shop_toad_gold.png",
    'Red Mushroom': "images/dice/dice_shop_toad_red.png",
    'Reverse Mushroom': "images/dice/dice_shop_toad_reverse.png",
    'Warp Block': "images/dice/dice_shop_toad_warp.png",
    'Genie Lamp': "images/dice/dice_shop_toad_lamp.png",
    'Key': "images/dice/dice_shop_toad_key.png",
}

let bowserShopDice = [
    'Cursed Mushroom',
    'Boo Bell',
    'Boo Spray',
    'Dueling Glove',
    'Plunder Chest',
    'Blue Lamp',
]

let diceBowserShopImages = {
    'Cursed Mushroom': "images/dice/dice_shop_bowser_curse.png",
    'Boo Bell': "images/dice/dice_shop_bowser_bell.png",
    'Boo Spray': "images/dice/dice_shop_bowser_spray.png",
    'Dueling Glove': "images/dice/dice_shop_bowser_duel.png",
    'Plunder Chest': "images/dice/dice_shop_bowser_plunder.png",
    'Blue Lamp': "images/dice/dice_shop_bowser_lamp.png",
}

const cursedDiceImages = [
    'images/dice/dice_cursed_01.png',
    'images/dice/dice_cursed_02.png',
    'images/dice/dice_cursed_03.png',
];

let bowserDice = [
    { side: 'Minus 10 Coins', weight: 2 },
    { side: 'Minus 20 Coins', weight: 2 },
    { side: 'Bowser Revolution', weight: 1 },
    { side: 'Minus 1 Star', weight: 1 },
];

let bowserDiceImages = {
    'Minus 10 Coins': "images/dice/dice_bowser_minus_10.png",
    'Minus 20 Coins': "images/dice/dice_bowser_minus_20.png",
    'Minus 1 Star': "images/dice/dice_bowser_minus_1.png",
    'Bowser Revolution': "images/dice/dice_bowser_revolution.png",
}

let bowserFuryDice = [
    { side: 'Minus 50 Coins', weight: 1.5 },  // 15% chance
    { side: 'Minus 75 Coins', weight: 1.5 },  // 15% chance
    { side: 'Minus 100 Coins', weight: 1 },  // 10% chance
    { side: 'Minus 2 Star', weight: 1 },  // 10% chance
    { side: 'Minus 3 Star', weight: 1 },  // 10% chance
    { side: 'Minus All Coins', weight: 1 }, // 10% chance
    { side: 'Plus 500 Coins', weight: .1}, // 1% chance
];

let bowserFuryDiceImages = {
    'Minus 50 Coins': "images/dice/dice_bowser_fury_minus_50.png",
    'Minus 75 Coins': "images/dice/dice_bowser_fury_minus_75.png",
    'Minus 100 Coins': "images/dice/dice_bowser_fury_minus_100.png",
    'Minus 2 Star': "images/dice/dice_bowser_fury_minus_2.png",
    'Minus 3 Star': "images/dice/dice_bowser_fury_minus_3.png",
    'Minus All Coins': "images/dice/dice_bowser_fury_anarchy.png",
    'Plus 500 Coins': "images/dice/dice_bowser_fury_plus_500.png",
}

let blockDice = [
    { side: 'Lucky Charm', weight: 2 },  // 20% chance
    { side: 'Star', weight: 1 },  // 10% chance
    { side: 'Twenty Coins', weight: 3 },  // 30% chance
    { side: 'Item Bag', weight: 2 },  // 20% chance
    { side: 'Koopa Card', weight: 2 },  // 20% chance
];

let blockDiceImages = {
    'Lucky Charm': 'images/dice/dice_block_charm.png',
    'Star': 'images/dice/dice_block_star.png',
    'Twenty Coins': 'images/dice/dice_block_twenty.png',
    'Item Bag': 'images/dice/dice_block_bag.png',
    'Koopa Card': 'images/dice/dice_block_koopa.png',
}

const miniDiceImages = [
    'images/dice/dice_mini_01.png',
    'images/dice/dice_mini_02.png',
    'images/dice/dice_mini_03.png',
    'images/dice/dice_mini_04.png',
    'images/dice/dice_mini_05.png',
    'images/dice/dice_mini_06.png',
];

let chanceDice = [
    'Chance Ten',
    'Chance Twenty',
    'Chance Thirty',
    'Chance All Coins',
    'Chance One Star',
    'Chance Two Star',
    'Chance All Stars',
]

let chanceDiceImages = {
    'Chance Ten': 'images/dice/dice_chance_ten.png',
    'Chance Twenty': 'images/dice/dice_chance_twenty.png',
    'Chance Thirty': 'images/dice/dice_chance_thirty.png',
    'Chance All Coins': 'images/dice/dice_chance_all_coins.png',
    'Chance One Star': 'images/dice/dice_chance_one_star.png',
    'Chance Two Star': 'images/dice/dice_chance_two_stars.png',
    'Chance All Stars': 'images/dice/dice_chance_all_stars.png',
}

let battleDice = [
    'Battle Five',
    'Battle Ten',
    'Battle Fifteen',
    'Battle Twenty',
    'Battle Twenty Five',
    'Battle Thirty',
]

let battleDiceImages = {
    'Battle Five': 'images/dice/dice_battle_five.png',
    'Battle Ten': 'images/dice/dice_battle_ten.png',
    'Battle Fifteen': 'images/dice/dice_battle_fifteen.png',
    'Battle Twenty': 'images/dice/dice_battle_twenty.png',
    'Battle Twenty Five': 'images/dice/dice_battle_twenty_five.png',
    'Battle Thirty': 'images/dice/dice_battle_thirty.png',
}

window.addEventListener("load", (event) => {
    const spaceOptions = document.querySelectorAll('.space-option');
    const modal = document.getElementById('spaceModal');
    const hiddenBlockModal = document.getElementById('hiddenBlockModal');
    const hiddenBlockClose = document.getElementById('hiddenBlockClose');

    spaceOptions.forEach(option => {
        option.addEventListener('click', async event => {
            event.stopPropagation();
            if (!awaitingLanding || modal.style.display !== 'block') return;
            setAwaitingLanding(false);

            const space = option.dataset.spaceType;
            modal.style.display = 'none';

            try {
                let landingAmount;
                let boughtStar = false;
                selectedSpace = space;
                if (space === 'star') {
                    const purchase = await resolveStarLanding();
                    selectedSpace = 'blue';
                    boughtStar = purchase === 'bought';
                    if (purchase === 'unaffordable') landingAmount = 5;
                }
                updateStats();

                const hasHiddenBlock = selectedSpace === 'blue' && !boughtStar && Math.random() < 1 / 8;
                await applyLandingEffect(space === 'star' ? 'blue' : space, landingAmount);
                if (hasHiddenBlock) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    hiddenBlockModal.style.display = 'flex';
                }
            } finally {
                movementPending = false;
            }
        });
    });

    const hiddenBlockButton = hiddenBlockModal.querySelector('.hidden-block');
    let blockBreakTimer = null;

    function finishBlockBreak() {
        hiddenBlockModal.style.display = 'none';
        hiddenBlockModal.classList.remove('is-handing-off');
        hiddenBlockButton.classList.remove('is-breaking');
    }

    function rollHiddenBlockReward(overlap = false) {
        if (hiddenBlockModal.style.display !== 'flex' || abilityReveal.open) return;

        const rect = hiddenBlockButton.getBoundingClientRect();
        const origin = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height * (blockBreakTimer === null ? .5 : .4),
            width: rect.width
        };
        clearTimeout(blockBreakTimer);
        blockBreakTimer = null;

        if (overlap) {
            hiddenBlockModal.classList.add('is-handing-off');
            setTimeout(finishBlockBreak, 285);
        } else {
            finishBlockBreak();
        }
        revealHiddenBlockReward(origin);
    }

    hiddenBlockClose.addEventListener('click', () => rollHiddenBlockReward());
    hiddenBlockButton.addEventListener('click', () => {
        if (hiddenBlockModal.style.display !== 'flex' || blockBreakTimer !== null || abilityReveal.open) return;

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            rollHiddenBlockReward();
            return;
        }

        hiddenBlockButton.classList.add('is-breaking');
        blockBreakTimer = setTimeout(() => rollHiddenBlockReward(true), 135);
    });

});
 
// Function to get a random item based on weights (I am using this with the bowser and bowser fury dice so that the chances of getting the really bad stuff is not as high)
// Give each outcome a slice of the random draw proportional to its weight.
function getRandomItemWithWeightedProbability(array) {
    const totalWeight = array.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.random() * totalWeight;
    for (const item of array) {
        if (random < item.weight) {
            return item.side;
        }
        random -= item.weight;
    }
}

// Function to display the total of all moves
function displayTotalMoves() {
    const totalMovesElement = document.getElementById('total-moves-content');
    // Update the text content with the total moves
    totalMovesElement.textContent = totalMoves;
}

// Function to update the "turn" dropdown menu by 1. This must be above the rollDice function for this to work.
function updateTurnDropdown() {
    const turnSelect = document.getElementById('turn_drop_down');
    turnSelect.value = currentTurn.toString();
    displayTotalMoves();
}

// Function to open the stats modal
function openStatsModal() {
    displayTotalMoves();
    updateStatsOnPage();
    document.getElementById('stats-modal').style.display = 'block';
}

function closeStatsModal() {
    setStatsEditing(false);
    document.getElementById('stats-modal').style.display = 'none';
}

// Function to set the default image based on the selected roll type
function setDefaultImage() {
    const defaultImage = defaultImages[rollType];
    document.querySelector("#die-0").setAttribute("src", defaultImage);
    document.getElementById("bowser-fury-flames").hidden = rollType !== "bowserFury";
}

const snowButton = document.getElementById('snowButton');
const snowfall = document.querySelector('.game-snow');
const snowfallPreferenceKey = 'board_game_snowfall';

function setSnowfallEnabled(enabled) {
    snowfall.hidden = !enabled;
    snowButton.setAttribute('aria-pressed', String(enabled));
    snowButton.title = enabled ? 'Turn snowfall off' : 'Turn snowfall on';
}

try {
    setSnowfallEnabled(localStorage.getItem(snowfallPreferenceKey) !== 'off');
} catch {
    setSnowfallEnabled(true);
}

snowButton.addEventListener('click', () => {
    const enabled = snowfall.hidden;
    setSnowfallEnabled(enabled);
    try {
        localStorage.setItem(snowfallPreferenceKey, enabled ? 'on' : 'off');
    } catch {
        // The toggle still works for this page when storage is unavailable.
    }
});

// Function to toggle mute state
function preloadGameAudio(audio) {
    audio.preload = 'auto';
    audio.load();
    return audio;
}

function toggleMute() {
    var audio = document.getElementById("diceAudio");
    var muteIcon = document.getElementById("muteIcon");

    // Toggle the muted property of the audio element
    audio.muted = !audio.muted;

    // Change the icon based on the muted state
    if (audio.muted) {
        muteIcon.className = "fa fa-volume-mute fa-fw";
    } else {
        muteIcon.className = "fa fa-volume-up fa-fw";
    }
}

//This function plays a rolling dice audio file when the dice is clicked.
function playAudio() {
    var audio = document.getElementById("diceAudio");
    // Check if the audio is not muted before playing
    if (!audio.muted) {
        audio.play();
    }
}

// Function to shake the dice images
function shakeDice() {
    playAudio();
    moveDice.forEach(function(die) {
        die.classList.add("shake");
    });

    setTimeout(function() {
        moveDice.forEach(function(die) {
            die.classList.remove("shake");
        });
    }, 1250);
}

const landingSpaceModal = document.getElementById('spaceModal');
const closeLandingSpaceButton = document.getElementById('close-landing-space');

chooseLandingButton.addEventListener('click', () => {
    if (!awaitingLanding || rewardRollPending || abilityReveal.open || diceEvent.open || gameGuyPlaying) return;
    landingSpaceModal.style.display = 'block';
    closeLandingSpaceButton.focus({ preventScroll: true });
});

function closeLandingSpacePicker() {
    landingSpaceModal.style.display = 'none';
    chooseLandingButton.focus({ preventScroll: true });
}

closeLandingSpaceButton.addEventListener('click', closeLandingSpacePicker);
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || landingSpaceModal.style.display !== 'block') return;
    event.preventDefault();
    closeLandingSpacePicker();
});

document.addEventListener('DOMContentLoaded', () => {
  // For every dropDownContainer on the page…
  document.querySelectorAll('.dropDownContainer').forEach(container => {
    const img = container.querySelector('img');
    const select = container.querySelector('select');

    if (!img || !select) return; // safety check

    img.style.cursor = 'pointer'; // visual cue

    img.addEventListener('click', () => {
      // Prefer modern showPicker if available
      if (typeof select.showPicker === 'function') {
        select.showPicker();
        return;
      }

      // Fallback behavior
      select.focus();

      const event = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        view: window
      });

      select.dispatchEvent(event);
    });
  });

  itemSlots.forEach((slot, index) => {
    slot.dataset.slotNumber = index + 1;
    setSlotItem(slot, 'Item');
  });

  // Restore saved game state (survives refresh)
  loadState();

  // Save when dropdowns change
  const turnDropdown = document.getElementById('turn_drop_down');
  const starDropdown = document.getElementById('star_drop_down');
  const coinDropdown = document.getElementById('coin_drop_down');
  turnDropdown?.addEventListener('change', () => {
    if (movementPending || skipperFirstRoll !== null) {
      turnDropdown.value = String(currentTurn);
      return;
    }
    currentTurn = Number(turnDropdown.value);
    saveState();
  });
  if (starDropdown) starDropdown.addEventListener('change', saveState);
  if (coinDropdown) coinDropdown.addEventListener('change', saveState);

const resetBtn = document.getElementById('reset-game-button');
if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    if ((movementPending && !awaitingLanding) || rewardRollPending || gameGuyPlaying || abilityReveal.open || diceEvent.open) return;
    const confirmReset = window.confirm('Reset the game and clear your stats and items?');
    if (!confirmReset) return;

    resetGameState();

    // Close the stats modal after reset
    if (typeof closeStatsModal === 'function') {
      closeStatsModal();
    } else {
      // Fallback: hide the modal directly if your close function isn't in scope
      const statsModal = document.getElementById('statsModal');
      if (statsModal) statsModal.style.display = 'none';
    }
  });
}
});

function renderLastMovementRoll() {
    const badge = document.getElementById('last-movement-roll');
    const total = document.getElementById('last-movement-total');
    const value = lastMovementRoll?.value;
    const hasRoll = Number.isInteger(value) && value > 0;
    const face = hasRoll ? movementBadgeImages[value] : null;
    badge.hidden = !face;
    if (face) {
        badge.src = face;
        badge.alt = `Last movement roll: ${value}`;
    } else {
        badge.removeAttribute('src');
        badge.alt = '';
    }
    if (total) {
        total.hidden = !hasRoll || Boolean(face);
        total.textContent = total.hidden ? '' : String(value);
        total.setAttribute('aria-label', total.hidden ? '' : `Last movement roll: ${value}`);
    }
}

function renderMovementBonus() {
    const holder = document.getElementById('movement-bonus');
    const red = document.getElementById('pending-red-mushroom');
    const gold = document.getElementById('pending-gold-mushroom');
    if (!holder || !red || !gold) return;
    red.hidden = !pendingMushrooms.red;
    gold.hidden = !pendingMushrooms.gold;
    holder.hidden = red.hidden && gold.hidden;
    if (!holder.hidden) {
        holder.setAttribute('aria-label', `Next movement roll bonus: +${pendingMushrooms.red * 5 + pendingMushrooms.gold * 10}`);
    }
    displayDiceThumbnailImages(getCurrentDiceImages());
}

// Build a local SVG for a bonus label or a combined roll with no matching PNG.
function movementNumberImage(text, dieFace = false) {
    const background = dieFace ? '<rect x="16" y="16" width="208" height="208" rx="32" fill="white" stroke="#191919" stroke-width="8"/>' : '';
    const fontSize = text.length > 3 ? 66 : 100;
    const fill = dieFace ? '#191919' : '#ffe078';
    const outline = dieFace ? 'none' : '#3b2100';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">${background}<text x="120" y="154" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="${fontSize}" fill="${fill}" stroke="${outline}" stroke-width="5" paint-order="stroke">${text}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

function recordMovementRoll(value, image) {
    totalMoves += value;
    lastMovementRoll = { value };
    renderLastMovementRoll();
    document.querySelector('#die-0').src = image;
}

function renderSkipperStatus() {
    const status = document.getElementById('skipper-status');
    const waitingForSecondRoll = skipperFirstRoll > 0;
    status.hidden = skipperFirstRoll === null;
    status.classList.toggle('awaiting-second-roll', waitingForSecondRoll);
    status.textContent = waitingForSecondRoll ? '1 / 2' : '0 / 2';
    status.setAttribute('aria-label', waitingForSecondRoll
        ? 'Skipper: one of two rolls complete'
        : 'Skipper: two rolls available');
    renderAbilitySlot();
}

// Hold the first Skipper roll for the second throw, then record the combined move and offer the landing picker.
async function finishMovementRoll(value, image) {
    const die = document.getElementById('die-0');
    if (skipperFirstRoll === 0) {
        skipperFirstRoll = value;
        die.dataset.value = value;
        renderSkipperStatus();
        saveState();
        movementPending = false;
        return;
    }

    if (skipperFirstRoll !== null) {
        const firstRoll = skipperFirstRoll;
        die.dataset.value = value;
        die.src = image;
        await actionDelay(650);

        const bonusName = `+${firstRoll}`;
        try {
            await showRewardReveal({
                image: movementNumberImage(bonusName),
                name: bonusName,
                destination: die,
                revealDuration: 1300,
                movementBoost: true
            });
        } catch (error) {
            console.error('Skipper roll animation failed:', error);
        }

        const combined = firstRoll + value;
        console.log(`Skipper total: ${firstRoll} + ${value} = ${combined}`);
        value = combined;
        image = moveDiceImages[value] ?? extendedDiceImages[value - 11] ?? movementNumberImage(String(value), true);
        currentTurn += 2;
        skipperFirstRoll = null;
        renderSkipperStatus();
    } else {
        currentTurn++;
    }

    die.dataset.value = value;
    recordMovementRoll(value, image);
    updateTurnDropdown();
    setAwaitingLanding(true);
    saveState();
}

function rollMovementDice(sides, getFace) {
    if (movementPending) return;
    if (currentTurn >= MAX_TURNS) {
        alert('Game over!');
        return;
    }

    movementPending = true;
    const diceName = diceChoices[rollType];
    shakeDice();
    setTimeout(async () => {
        const value = Math.floor(Math.random() * sides) + 1;
        console.log(`${diceName} roll: ${value}`);
        const die = document.getElementById('die-0');
        const bonus = pendingMushrooms.red * 5 + pendingMushrooms.gold * 10;
        const total = value + bonus;
        const baseFace = getFace(value);
        let face = baseFace;
        die.src = baseFace;
        die.style.visibility = 'visible';

        if (bonus) {
            for (const [color, points] of [['red', 5], ['gold', 10]]) {
                const count = pendingMushrooms[color];
                if (!count) continue;
                const icon = document.getElementById(`pending-${color}-mushroom`);
                const bounds = icon?.getBoundingClientRect();
                const origin = bounds?.width ? {
                    x: bounds.left + bounds.width / 2,
                    y: bounds.top + bounds.height / 2,
                    width: bounds.width
                } : undefined;
                const name = `+${count * points}`;
                const intermediate = value + (color === 'red' ? count * points : bonus);
                try {
                    await showRewardReveal({
                        image: movementNumberImage(name),
                        name,
                        destination: die,
                        origin,
                        revealDuration: 1300,
                        movementBoost: true
                    });
                } catch (error) {
                    console.error('Movement bonus reveal failed:', error);
                } finally {
                    pendingMushrooms[color] = 0;
                    renderMovementBonus();
                }
                face = moveDiceImages[intermediate] ?? extendedDiceImages[intermediate - 11] ?? movementNumberImage(String(intermediate), true);
                die.src = face;
            }
        }

        await finishMovementRoll(total, face);
    }, 1250);
}

const landingDice = {
    lucky: 'lucky',
    item: 'toadShop',
    bowser: 'bowser',
    battle: 'battle'
};

// Dispatch the landing reward, event, or dice switch after the destination is selected.
async function applyLandingEffect(space, landingAmount) {
    const coinCounter = document.getElementById('coin_drop_down');
    if (space === 'blue' || space === 'red') {
        const amount = landingAmount ?? (currentTurn > MAX_TURNS - FINAL_TURNS ? 10 : 5);
        const earnsCoins = space === 'blue' || selectedAbility === 'color-blind';
        await revealLandingCoins(coinCounter, earnsCoins ? amount : -amount);
    } else if (Object.hasOwn(landingDice, space)) {
        setRollType(landingDice[space]);
    } else if (space === 'bank') {
        await collectBankCoins();
    } else if (space === 'chance') {
        await playChanceTime();
    } else if (space === 'event') {
        await playSnowballEvent();
    } else if (space === 'gameguy') {
        await playGameGuy({ fromLanding: true });
    }
}

const STAR_COST = 20;

async function buyStar(coinCounter, cost = STAR_COST, beforeStar) {
    await revealLandingCoins(coinCounter, -cost);
    if (beforeStar) await beforeStar();
    await revealCounterChange(document.getElementById('star_drop_down'), 1, {
        image: 'images/star.svg',
        name: '+1 Star',
        revealDuration: 1800
    });
}

// Run the shared purchase prompt and report the outcome to callers that also apply a landing effect.
async function resolveStarLanding() {
    const dialog = document.getElementById('star-purchase');
    const coinCounter = document.getElementById('coin_drop_down');
    const canBuy = Number(coinCounter.value) >= STAR_COST;
    dialog.querySelector('h3').textContent = canBuy ? 'Buy a Star?' : 'Not Enough Coins';
    dialog.querySelector('p').textContent = canBuy
        ? `Would you like to buy a star for ${STAR_COST} coins?`
        : `You need ${STAR_COST} coins to buy a star.`;
    const yes = dialog.querySelector('[value="buy"]');
    yes.hidden = !canBuy;
    dialog.querySelector('[value="skip"]').textContent = canBuy ? 'No' : 'OK';
    dialog.returnValue = '';
    const decision = await new Promise(resolve => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true });
        dialog.showModal();
    });
    if (!canBuy) return 'unaffordable';
    if (decision !== 'buy') return 'declined';

    // Check the balance again before issuing either purchase animation.
    if (Number(coinCounter.value) < STAR_COST) return resolveStarLanding();
    await buyStar(coinCounter);
    return 'bought';
}

const SNOWBALL_SURGE_MULTIPLIER = 2.4;
const SNOWBALL_JUMP_MS = 560;

// Use an inset hitbox so a portrait’s surrounding transparent pixels do not cause collisions.
function snowballTouchesPlayer(ball, player, radius) {
    const centerX = ball.left + ball.width / 2;
    const centerY = ball.top + ball.height / 2;
    // Character portraits have transparent margins. Use an inset body box.
    const left = player.left + player.width * .2;
    const right = player.right - player.width * .2;
    const top = player.top + player.height * .12;
    const bottom = player.bottom - player.height * .14;
    const x = Math.max(left, Math.min(centerX, right));
    const y = Math.max(top, Math.min(centerY, bottom));
    return (centerX - x) ** 2 + (centerY - y) ** 2 < radius ** 2;
}

async function playSnowballEvent() {
    const dialog = document.getElementById('snowball-game');
    if (!dialog) return;

    const direction = Math.random() < 1 / 3 ? 'right' : 'left';
    const travelSign = direction === 'right' ? 1 : -1;
    const directionArrow = document.getElementById('snowball-direction');
    dialog.dataset.direction = direction;
    directionArrow.textContent = direction === 'right' ? '\u2192' : '\u2190';
    directionArrow.setAttribute('aria-label', `Snowballs move ${direction}`);

    const track = document.getElementById('snowball-track');
    const ball = document.getElementById('snowball');
    const player = document.getElementById('snowball-player');
    const instructions = document.getElementById('snowball-instructions');
    const result = document.getElementById('snowball-result');
    const start = document.getElementById('start-snowball');
    const practice = document.getElementById('practice-snowball');
    const retry = document.getElementById('retry-snowball');
    const done = document.getElementById('done-snowball');
    delete done.dataset.modalDismiss;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let jump;
    let spin;
    let canJump = false;

    function jumpOnce() {
        if (!canJump || (jump && jump.playState !== 'finished')) return;
        jump?.cancel();
        playSnowballSound(false);
        jump = player.animate([
            { transform: 'translateY(0)', easing: 'ease-out' },
            { transform: 'translateY(-62px)', offset: .3 },
            { transform: 'translateY(-62px)', offset: .63, easing: 'ease-in' },
            { transform: 'translateY(0)' }
        ], { duration: SNOWBALL_JUMP_MS });
    }

    function onTap(event) {
        if (event.isPrimary && event.button === 0) jumpOnce();
    }

    function onJumpClick(event) {
        if (event.detail === 0) jumpOnce();
    }

    function preventDismiss(event) {
        event.preventDefault();
    }

    function onJumpKey(event) {
        if (event.code !== 'Space' || !canJump) return;
        event.preventDefault();
        if (!event.repeat) jumpOnce();
    }

    function chooseButton(...buttons) {
        const visible = buttons.filter(Boolean);
        const handlers = new AbortController();
        for (const button of [start, practice, retry, done].filter(Boolean)) {
            button.hidden = !visible.includes(button);
        }
        return new Promise(resolve => {
            for (const button of visible) {
                button.addEventListener('click', () => {
                    handlers.abort();
                    if (button === start || button === practice || button === retry) {
                        const audio = getGameAudioContext();
                        if (audio && audio.state !== 'running') audio.resume().catch(() => {});
                    }
                    resolve(button);
                }, { signal: handlers.signal });
            }
            visible[0].focus();
        });
    }

    function showMenu() {
        spin?.cancel();
        instructions.textContent = 'Jump over all three snowballs. Tap anywhere on the screen or press Space to jump.';
        result.textContent = '';
        return chooseButton(practice, start);
    }

    async function runRound(isPractice) {
        jump?.cancel();
        jump = null;
        for (const button of [start, practice, retry, done].filter(Boolean)) button.hidden = true;
        spin?.cancel();
        track.disabled = false;
        track.focus({ preventScroll: true });
        instructions.textContent = 'Tap anywhere on the screen or press Space to jump.';
        result.textContent = 'Ready?';

        const approaches = [1900, 1675, 1050];
        const gaps = [250, 380, 520];
        let cleared = true;
        for (let index = 0; index < 3; index++) {
            const [gap] = gaps.splice(Math.floor(Math.random() * gaps.length), 1);
            // The fastest approach is last in the list and can't be chosen first.
            const eligible = index === 0 ? approaches.length - 1 : approaches.length;
            const [baseMs] = approaches.splice(Math.floor(Math.random() * eligible), 1);
            await actionDelay(gap + Math.random() * 100);
            result.textContent = `Snowball ${index + 1} of 3`;
            if (await rollSnowball(baseMs)) {
                cleared = false;
                result.textContent = 'Hit!';
                playSnowballSound(true);
                const pose = getComputedStyle(player).transform;
                jump?.cancel();
                spin = player.animate(reduceMotion ? [{ opacity: 1 }, { opacity: .35 }] : [
                    { transform: pose, opacity: 1 },
                    { transform: `translate(${24 * travelSign}px, -30px) rotate(${220 * travelSign}deg)`, opacity: 1, offset: .4 },
                    { transform: `translate(${100 * travelSign}px, 20px) rotate(${720 * travelSign}deg) scale(.5)`, opacity: 0 }
                ], { duration: reduceMotion ? 180 : 620, easing: 'ease-out', fill: 'forwards' });
                await spin.finished;
                break;
            }
        }
        track.disabled = true;
        instructions.textContent = '';
        result.textContent = isPractice
            ? (cleared ? 'Nice jumps! You cleared all three snowballs.' : 'The snowball hit you. Try again?')
            : (cleared ? 'Nice jumps! Stay on your space.' : `You were hit by a snowball! Move ${direction} to the nearest blue space with a red outline.`);
    }

    async function rollSnowball(baseMs) {
        ball.hidden = false;
        const trackWidth = track.clientWidth;
        const impactDistance = .76 * trackWidth;
        const diameter = ball.offsetWidth;
        const radius = diameter / 2;
        const totalDistance = trackWidth + diameter;
        const slowMs = baseMs * radius / impactDistance;
        const fastSpeed = impactDistance * SNOWBALL_SURGE_MULTIPLIER / baseMs;
        const duration = slowMs + (totalDistance - radius) / fastSpeed;
        const rotation = reduceMotion ? 0 : 900 * travelSign;
        const motion = ball.animate([
            { transform: 'translateX(0)' },
            {
                transform: `translateX(${radius * travelSign}px) rotate(${rotation * radius / totalDistance}deg)`,
                offset: slowMs / duration
            },
            { transform: `translateX(${totalDistance * travelSign}px) rotate(${rotation}deg)` }
        ], { duration, easing: 'linear', fill: 'forwards' });

        let onContact;
        const contact = new Promise(resolve => { onContact = resolve; });
        let frame;
        function checkContact() {
            if (snowballTouchesPlayer(ball.getBoundingClientRect(), player.getBoundingClientRect(), radius)) {
                onContact(true);
                return;
            }
            frame = requestAnimationFrame(checkContact);
        }

        canJump = true;
        frame = requestAnimationFrame(checkContact);
        try {
            return await Promise.race([contact, motion.finished.then(() => false)]);
        } finally {
            canJump = false;
            cancelAnimationFrame(frame);
            ball.hidden = true;
            motion.cancel();
        }
    }

    player.src = document.getElementById('character-image').getAttribute('src') || 'images/mario_main_img.png';
    ball.hidden = true;
    track.disabled = true;
    dialog.addEventListener('cancel', preventDismiss);
    dialog.addEventListener('selectstart', preventDismiss);
    dialog.addEventListener('contextmenu', preventDismiss);
    dialog.addEventListener('keydown', onJumpKey);
    dialog.addEventListener('pointerdown', onTap);
    track.addEventListener('click', onJumpClick);
    dialog.showModal();

    try {
        snowballMusic.start();
        let choice = await showMenu();
        while (choice === practice) {
            await runRound(true);
            choice = await chooseButton(retry, done) === retry ? practice : await showMenu();
        }
        await runRound(false);
        done.dataset.modalDismiss = 'Close window';
        await chooseButton(done);
    } finally {
        snowballMusic.fadeOut();
        spin?.cancel();
        track.removeEventListener('click', onJumpClick);
        dialog.removeEventListener('pointerdown', onTap);
        dialog.removeEventListener('keydown', onJumpKey);
        dialog.removeEventListener('cancel', preventDismiss);
        dialog.removeEventListener('selectstart', preventDismiss);
        dialog.removeEventListener('contextmenu', preventDismiss);
        dialog.close();
    }
}

function revealLandingCoins(counter, amount) {
    const redSpaceLoss = amount < 0;
    return revealCounterChange(counter, amount, {
        image: redSpaceLoss ? RED_COIN_ICON : COIN_ICON,
        name: `${redSpaceLoss ? '\u2212' : '+'}${Math.abs(amount)} Coins`,
        revealDuration: redSpaceLoss ? 1800 : 1500,
        coinLanding: true,
        redSpaceLoss
    });
}

const actionsMenu = document.getElementById('actions-menu');
const mrBlizzardMenu = document.getElementById('mr-blizzard-menu');
const mrBlizzardChoices = document.getElementById('mr-blizzard-choices');
const mrBlizzardConfirm = document.getElementById('mr-blizzard-confirm');
const mrBlizzardSent = document.getElementById('mr-blizzard-sent');
const mrBlizzardPay = document.getElementById('mr-blizzard-pay');
const mrBlizzardSend = document.getElementById('mr-blizzard-send');
const mrBlizzardNo = document.getElementById('mr-blizzard-no');
const mrBlizzardInsufficient = document.getElementById('mr-blizzard-insufficient');
const mrBlizzardCost = 5;
let mrBlizzardPaying = false;

document.getElementById('open-mr-blizzard').addEventListener('click', () => {
    actionsMenu.close();
    mrBlizzardChoices.hidden = false;
    mrBlizzardConfirm.hidden = true;
    mrBlizzardSent.hidden = true;
    mrBlizzardMenu.showModal();
    mrBlizzardMusic.start();
});

mrBlizzardMenu.addEventListener('close', () => {
    if (!mrBlizzardMenu.open && !mrBlizzardPaying) mrBlizzardMusic.fadeOut();
});

mrBlizzardSend.addEventListener('click', () => {
    const counter = document.getElementById('coin_drop_down');
    mrBlizzardPay.disabled = Number(counter.value) < mrBlizzardCost;
    mrBlizzardInsufficient.hidden = !mrBlizzardPay.disabled;
    mrBlizzardChoices.hidden = true;
    mrBlizzardConfirm.hidden = false;
    (mrBlizzardPay.disabled ? mrBlizzardNo : mrBlizzardPay).focus();
});

mrBlizzardPay.addEventListener('click', async () => {
    if (!mrBlizzardMenu.open || mrBlizzardConfirm.hidden || rewardRollPending) return;
    const counter = document.getElementById('coin_drop_down');
    if (Number(counter.value) < mrBlizzardCost) {
        mrBlizzardPay.disabled = true;
        mrBlizzardInsufficient.hidden = false;
        mrBlizzardNo.focus();
        return;
    }

    mrBlizzardPaying = true;
    rewardRollPending = true;
    mrBlizzardMenu.close();
    try {
        await revealLandingCoins(counter, -mrBlizzardCost);
        mrBlizzardConfirm.hidden = true;
        mrBlizzardSent.hidden = false;
        mrBlizzardMenu.showModal();
        document.getElementById('mr-blizzard-done').focus();
    } finally {
        mrBlizzardPaying = false;
        rewardRollPending = false;
        if (!mrBlizzardMenu.open) mrBlizzardMusic.fadeOut();
    }
});

document.getElementById('mr-blizzard-defend').addEventListener('click', () => {
    mrBlizzardMenu.close();
    mrBlizzardMusic.fadeOut();
    playSnowballEvent();
});
const icePond = document.getElementById('ice-pond');
const testIce = document.getElementById('test-ice');
const iceShards = document.getElementById('ice-pond-shards');
const iceStatus = document.getElementById('ice-pond-status');
const iceBreakMap = document.getElementById('ice-break-map');
const iceBreakPlayer = document.getElementById('ice-break-player');
const iceShakeAudio = preloadGameAudio(new Audio('audio/ice_shake.mp3'));
const iceBreakAudio = preloadGameAudio(new Audio('audio/ice_break.mp3'));
iceShakeAudio.loop = true;
let iceShakeTimer = null;
let iceAudioStart = null;

function playIcePondSound(audio) {
    if (document.getElementById('diceAudio').muted) return;
    audio.currentTime = 0;
    return audio.play().catch(() => {});
}

document.getElementById('open-ice-pond').addEventListener('click', () => {
    testIce.disabled = false;
    testIce.classList.remove('is-shaking', 'is-broken');
    iceShards.hidden = true;
    iceShards.replaceChildren();
    iceBreakMap.hidden = true;
    iceStatus.textContent = 'Tap the ice to see if it holds.';
    actionsMenu.close();
    icePond.showModal();
});

testIce.addEventListener('click', async () => {
    if (testIce.disabled || !icePond.open) return;
    testIce.disabled = true;
    const audioStart = new AbortController();
    iceAudioStart = audioStart;
    const playback = playIcePondSound(iceShakeAudio);
    if (playback) {
        // Give the first playback a brief head start on a cold cache.
        let audioTimeout;
        await Promise.race([
            playback,
            new Promise(resolve => { audioTimeout = setTimeout(resolve, 600); })
        ]);
        clearTimeout(audioTimeout);
    }
    if (audioStart.signal.aborted || !icePond.open) return;
    iceAudioStart = null;
    testIce.classList.add('is-shaking');
    iceStatus.textContent = 'The ice is shaking...';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) navigator.vibrate?.([300, 100, 300, 100, 300, 100, 300, 100, 400]);

    iceShakeTimer = setTimeout(() => {
        iceShakeTimer = null;
        iceShakeAudio.pause();
        testIce.classList.remove('is-shaking');
        if (!icePond.open) return;
        if (Math.random() < .25) {
            testIce.classList.add('is-broken');
            const image = testIce.querySelector('img');
            iceShards.replaceChildren(...Array.from({ length: 4 }, () => image.cloneNode()));
            iceShards.hidden = false;
            playIcePondSound(iceBreakAudio);
            iceBreakPlayer.src = document.getElementById('character-image').src;
            iceBreakMap.hidden = false;
            iceStatus.textContent = 'The ice broke! Everyone on the ice moves to the bottom right corner of the pond.';
        } else {
            iceStatus.textContent = 'The ice did not break.';
        }
    }, 2000);
});

icePond.addEventListener('close', () => {
    iceAudioStart?.abort();
    iceAudioStart = null;
    iceShakeAudio.pause();
    iceBreakAudio.pause();
    if (iceShakeTimer === null) return;
    clearTimeout(iceShakeTimer);
    iceShakeTimer = null;
    navigator.vibrate?.(0);
});

const starAction = document.getElementById('star-action');
const starDraw = document.getElementById('draw-star-location');
const starResult = document.getElementById('star-action-result');
const starHint = document.getElementById('star-action-hint');
const starTrack = document.getElementById('star-space-track');
const starStage = document.getElementById('star-action-stage');
const blueLampCountOptions = document.getElementById('blue-lamp-count');
let blueLampStarCount = 1;
const starWinner = document.getElementById('star-winning-space');
const starFlight = document.getElementById('star-flight');
const starDrawImage = starDraw.querySelector('img');
const starActionTitle = document.getElementById('star-action-title');
const blueLampSmoke = document.getElementById('blue-lamp-smoke');
// The Blue Lamp reuses the Star Space dialog with its own controls, animation, and music.
let starFromBlueLamp = false;
const closeStar = document.getElementById('close-star-action');
let starAnimating = false;
const booAction = document.getElementById('boo-action');
const booHint = document.getElementById('boo-action-hint');
const booStatus = document.getElementById('boo-action-status');
const booBoard = document.getElementById('boo-board');
const booTarget = document.getElementById('boo-target');
const booDecoys = Array.from(booBoard.querySelectorAll('.boo-decoy'));
const startBoo = document.getElementById('start-boo-action');
const practiceBoo = document.getElementById('practice-boo-action');
const retryBoo = document.getElementById('retry-boo-practice');
const doneBoo = document.getElementById('done-boo-practice');
const closeBoo = document.getElementById('close-boo-action');
const BOO_ROUND_MS = 5000;
const BOO_GRID_SIZE = 9;
const BOO_COIN_STEP = 5;
const actionDelay = ms => new Promise(resolve => setTimeout(resolve, ms));
let booBusy = false;
// Absolute cutoff for counting taps, even when the countdown display updates late.
let booDeadline = 0;
let booHits = 0;
let booPosition = -1;
let booFeedbackTimer;
let gameAudioContext;

document.getElementById('open-actions').addEventListener('click', () => {
    if ((!movementPending || awaitingLanding) && !rewardRollPending && !booBusy) actionsMenu.showModal();
});

buyStarOnRouteButton.addEventListener('click', async () => {
    if (!awaitingLanding || rewardRollPending) return;
    actionsMenu.close();
    rewardRollPending = true;
    try {
        await resolveStarLanding();
    } finally {
        rewardRollPending = false;
    }
});

function openStarAction(fromBlueLamp = false) {
    starFromBlueLamp = fromBlueLamp;
    blueLampStarCount = 1;
    blueLampCountOptions.hidden = !fromBlueLamp;
    starStage.hidden = fromBlueLamp;
    starWinner.classList.remove('has-two-stars');
    starAction.classList.toggle('is-blue-lamp', fromBlueLamp);
    starHint.style.visibility = '';
    starActionTitle.textContent = fromBlueLamp ? 'Blue Lamp' : 'Star Space';
    starDrawImage.src = fromBlueLamp ? 'images/items/lamp_blue_blank.png' : 'images/star.svg';
    starAction.classList.remove('has-fullscreen-rays');
    starDraw.disabled = false;
    starDraw.style.visibility = '';
    starDraw.setAttribute('aria-label', fromBlueLamp ? 'Tap the Blue Lamp to move the star' : 'Reveal the next star space');
    starHint.textContent = fromBlueLamp ? 'How many stars need to move?' : 'Tap the star to reveal its next blue space.';
    starTrack.hidden = true;
    starWinner.hidden = true;
    starFlight.hidden = true;
    starResult.textContent = '';
    closeStar.disabled = fromBlueLamp;
    starAction.showModal();
    if (fromBlueLamp) blueLampCountOptions.querySelector('button').focus();
    else starDraw.focus();
}

blueLampCountOptions.addEventListener('click', event => {
    const choice = event.target.closest('[data-star-count]');
    if (!choice || blueLampCountOptions.hidden) return;
    blueLampStarCount = Number(choice.dataset.starCount);
    blueLampCountOptions.hidden = true;
    starStage.hidden = false;
    starHint.textContent = blueLampStarCount === 2 ? 'Tap the lamp to move both stars!' : 'Tap the lamp to move the star!';
    starDraw.focus();
});

document.getElementById('open-star-action').addEventListener('click', () => {
    actionsMenu.close();
    openStarAction();
});

starAction.addEventListener('close', () => {
    if (starFromBlueLamp) blueLampMusic.fadeOut();
});

starAction.addEventListener('cancel', event => {
    if (starAnimating || (starFromBlueLamp && !starDraw.disabled)) event.preventDefault();
});

async function squeezeAndSmoke(lamp, smoke) {
    const squeeze = lamp.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.12, .74)', offset: .48 },
        { transform: 'scale(1)' }
    ], { duration: 290, easing: 'ease-out' });
    smoke.hidden = false;
    smoke.animate([
        { transform: 'translate(-50%, -50%) scale(.15)', opacity: 0 },
        { transform: 'translate(-70%, -80%) scale(1)', opacity: 1, offset: .24 },
        { transform: 'translate(-92%, -108%) scale(1.3)', opacity: .82, offset: .56 },
        { transform: 'translate(-115%, -135%) scale(1.65)', opacity: 0 }
    ], { delay: 75, duration: 1050, easing: 'ease-out', fill: 'both' });
    await squeeze.finished;
}

// Translate and shrink the image between two screen positions while adding lift and rotation.
function animateBoardArc(image, start, landing, endScale = .38) {
    image.style.left = `${start.left}px`;
    image.style.top = `${start.top}px`;
    image.style.width = `${start.width}px`;
    image.hidden = false;

    const dx = landing.left + landing.width / 2 - start.left - start.width / 2;
    const dy = landing.top + landing.height / 2 - start.top - start.height / 2;
    const arc = Array.from({ length: 13 }, (_, index) => {
        const progress = index / 12;
        const lift = Math.min(70, start.top * .4) * 4 * progress * (1 - progress);
        const scale = 1 + (endScale - 1) * progress;
        return {
            transform: `translate(${dx * progress}px, ${dy * progress - lift}px) rotate(${720 * progress}deg) scale(${scale})`
        };
    });
    return image.animate(arc, { duration: 1050, easing: 'ease-in-out', fill: 'forwards' }).finished;
}

const STAR_BOARD_BLUE_SPACES = 42;

// Pick numbered blue spaces, keeping a minimum gap around the circular board for two stars.
function chooseStarSpaces(count) {
    const boardSize = STAR_BOARD_BLUE_SPACES;
    const minimumGap = 11;
    const first = 1 + Math.floor(Math.random() * boardSize);
    if (count === 1) return [first];

    // Keep the minimum separation even across the boundary between the last and first spaces.
    const offset = minimumGap + Math.floor(Math.random() * (boardSize - 2 * minimumGap + 1));
    return [first, (first - 1 + offset) % boardSize + 1];
}

starDraw.addEventListener('click', async () => {
    if (starDraw.disabled || starStage.hidden) return;
    starAnimating = true;
    starDraw.disabled = true;
    closeStar.disabled = true;

    const spaces = chooseStarSpaces(blueLampStarCount);
    const tracks = spaces.map(space => {
        const trackLength = 5;
        const firstSpace = Math.min(STAR_BOARD_BLUE_SPACES - trackLength + 1, Math.max(1, space - 2));
        const tiles = Array.from({ length: trackLength }, () => document.createElement('span'));
        return { tiles, landingTile: tiles[space - firstSpace] };
    });
    const flights = [starFlight];
    if (spaces.length === 2) {
        const secondFlight = starFlight.cloneNode();
        secondFlight.removeAttribute('id');
        secondFlight.classList.add('blue-lamp-star-flight');
        starStage.append(secondFlight);
        flights.push(secondFlight);
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
        if (starFromBlueLamp) starHint.style.visibility = 'hidden';
        else starHint.textContent = 'Choosing the next blue space...';
        let start = starDrawImage.getBoundingClientRect();
        if (starFromBlueLamp && !reducedMotion) {
            blueLampSmoke.style.left = `${start.left + start.width * .2}px`;
            blueLampSmoke.style.top = `${start.top + start.height * .36}px`;
            await squeezeAndSmoke(starDrawImage, blueLampSmoke);
            const plume = blueLampSmoke.getBoundingClientRect();
            const size = start.width * .62;
            start = {
                left: plume.left + (plume.width - size) / 2,
                top: plume.top + (plume.height - size) / 2,
                width: size,
                height: size
            };
        }
        starTrack.replaceChildren(...tracks.flatMap(track => track.tiles));
        starTrack.hidden = false;
        const landings = tracks.map(track => track.landingTile.getBoundingClientRect());
        if (!starFromBlueLamp) starDraw.style.visibility = 'hidden';

        if (!reducedMotion) {
            starTrack.animate([{ opacity: 0 }, { opacity: 0, offset: .24 }, { opacity: 1 }], 700);
            await Promise.all(flights.map((flight, index) => animateBoardArc(flight, start, landings[index])));
            tracks.forEach(({ landingTile }, index) => {
                landingTile.textContent = spaces[index];
                landingTile.classList.add('is-star-landing');
            });
            await actionDelay(240);
            flights.forEach(flight => flight.getAnimations().forEach(animation => animation.cancel()));
        }

        flights.forEach(flight => { flight.hidden = true; });
        starTrack.hidden = true;
        starDraw.style.visibility = 'hidden';
        const resultTiles = spaces.length === 1 ? [starWinner] : spaces.map(() => document.createElement('span'));
        if (spaces.length === 2) {
            starWinner.classList.add('has-two-stars');
            starWinner.replaceChildren(...resultTiles);
        }
        resultTiles.forEach((tile, index) => { tile.textContent = spaces[index]; });
        starWinner.hidden = false;
        const winner = starWinner.getBoundingClientRect();
        starAction.style.setProperty('--ray-origin-y', `${(winner.top + winner.height / 2) / window.innerHeight * 100}%`);
        starAction.classList.add('has-fullscreen-rays');
        if (!reducedMotion) {
            resultTiles.forEach((tile, index) => {
                const landing = landings[index];
                const target = tile.getBoundingClientRect();
                const x = landing.left + landing.width / 2 - target.left - target.width / 2;
                const y = landing.top + landing.height / 2 - target.top - target.height / 2;
                tile.animate([
                    { transform: `translate(${x}px, ${y}px) scale(${landing.width / target.width})` },
                    { transform: 'translate(0, 0) scale(1)' }
                ], { duration: 520, easing: 'cubic-bezier(.2,.75,.25,1)' });
            });
        }
        starHint.textContent = spaces.length === 1 ? 'Next star location' : 'Next star locations';
        starHint.style.visibility = '';
        starResult.textContent = spaces.map(space => `Blue space #${space}`).join(' and ');
    } finally {
        if (starFromBlueLamp && blueLampSmoke) {
            blueLampSmoke.hidden = true;
            blueLampSmoke.getAnimations().forEach(animation => animation.cancel());
        }
        starFlight.hidden = true;
        flights[1]?.remove();
        starAnimating = false;
        closeStar.disabled = false;
        closeStar.focus();
    }
});

for (const decoy of booDecoys) {
    const image = decoy.querySelector('img');
    image.addEventListener('error', () => {
        decoy.classList.add('uses-tinted-portrait');
        image.src = chancePlayers.boo.image;
    }, { once: true });
    image.src = 'images/boo_char_select_red.png';
}

function resetBooMenu() {
    const immune = selectedAbility === 'ghost-whisperer';
    booHint.hidden = immune;
    booStatus.textContent = immune ? 'Ghost Whisperer protects you. Boo takes no coins.' : '';
    booBoard.hidden = true;
    startBoo.hidden = immune;
    if (practiceBoo) practiceBoo.hidden = false;
    if (retryBoo) retryBoo.hidden = true;
    if (doneBoo) doneBoo.hidden = true;
    closeBoo.hidden = false;
    closeBoo.textContent = immune ? 'Done' : 'Cancel';
}

const booStealMenu = document.getElementById('boo-steal-menu');
const booStealOptions = document.getElementById('boo-steal-options');
const booStealSummary = document.getElementById('boo-steal-summary');
const booStealClose = document.getElementById('close-boo-steal');
const booChoiceMenu = document.getElementById('boo-choice-menu');
const booCoinCollection = document.getElementById('boo-coin-collection');
const booCoinWheel = document.getElementById('boo-coin-wheel');
let booCoinSelector;

booCoinCollection.addEventListener('cancel', event => event.preventDefault());

function askBooCoinsStolen() {
    booCoinCollection.showModal();
    booCoinSelector ??= setupCoinWheel(booCoinWheel, 0, booCoinCharge(0));
    booCoinSelector.reset();
    return new Promise(resolve => {
        booCoinCollection.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            const amount = booCoinSelector.read();
            booCoinCollection.close();
            resolve(amount);
        }, { once: true });
    });
}


const booStealCosts = { coins: 0, star: 50 };

document.getElementById('open-boo-action').addEventListener('click', () => {
    actionsMenu.close();
    booChoiceMenu.showModal();
    booMusic.start();
});

booChoiceMenu.addEventListener('close', () => {
    if (!booChoiceMenu.open && !booStealMenu.open && !booAction.open && !rewardRollPending) {
        booMusic.fadeOut();
    }
});

booStealMenu.addEventListener('close', () => {
    if (!booStealMenu.open && !rewardRollPending) booMusic.fadeOut();
});

document.getElementById('open-boo-steal').addEventListener('click', () => {
    const balance = Number(document.getElementById('coin_drop_down').value);
    booChoiceMenu.close();
    booStealOptions.hidden = false;
    for (const option of booStealOptions.querySelectorAll('button[data-steal]')) {
        option.disabled = balance < booStealCosts[option.dataset.steal];
    }
    booStealSummary.hidden = true;
    booStealClose.textContent = 'Cancel';
    booStealMenu.showModal();
});

function createBooGhost(dialog, width, height) {
    const ghost = new Image();
    ghost.src = BOO_BELL_GHOST_IMAGE;
    ghost.alt = '';
    Object.assign(ghost.style, {
        position: 'fixed',
        left: '50%',
        top: '50%',
        translate: '-50% -50%',
        transform: 'scale(.8)',
        width,
        height,
        objectFit: 'contain',
        zIndex: '2',
        pointerEvents: 'none'
    });
    dialog.append(ghost);
    return ghost;
}

function fadeBooGhost(ghost, from, to, duration = 2000) {
    return ghost.animate([{ opacity: from }, { opacity: to }], {
        duration,
        fill: 'both'
    }).finished;
}

async function revealBooBeforeStolenStar() {
    const dialog = document.getElementById('boo-star-appearance');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = 'min(calc(136vw - 64px), 432px, calc(100vw - 16px), calc(100dvh - 16px))';
    const ghost = createBooGhost(dialog, size, size);
    const keepOpen = event => event.preventDefault();
    dialog.addEventListener('cancel', keepOpen);
    dialog.showModal();

    try {
        if (!reduceMotion) await fadeBooGhost(ghost, 0, 1, 1000);
        await actionDelay(500);
        playBooLaugh();
        if (!reduceMotion) await fadeBooGhost(ghost, 1, 0, 1000);
    } finally {
        ghost.remove();
        dialog.close();
        dialog.removeEventListener('cancel', keepOpen);
    }
}

function openBooGame() {
    resetBooMenu();
    booAction.showModal();
}

booStealOptions.addEventListener('click', async event => {
    const choice = event.target.closest('button[data-steal]');
    if (!choice || choice.disabled || booStealOptions.hidden || !booStealMenu.open) return;

    const cost = booStealCosts[choice.dataset.steal];
    const counter = document.getElementById('coin_drop_down');
    if (Number(counter.value) < cost) return;
    if (choice.dataset.steal === 'coins') {
        booStealMenu.close();
        rewardRollPending = true;
        try {
            const stolen = await askBooCoinsStolen();
            if (stolen > 0) await revealLandingCoins(counter, stolen);
        } finally {
            booMusic.fadeOut();
            rewardRollPending = false;
        }
        return;
    }

    booStealMenu.close();
    rewardRollPending = true;
    try {
        await buyStar(counter, cost, revealBooBeforeStolenStar);
        booStealSummary.textContent = 'Paid 50 coins and gained 1 star. Have the other player subtract 1 star.';
        booStealSummary.hidden = false;
        booStealOptions.hidden = true;
        booStealClose.textContent = 'Done';
        booStealMenu.showModal();
        booStealClose.focus();
    } finally {
        if (!booStealMenu.open) booMusic.fadeOut();
        rewardRollPending = false;
    }
});

document.getElementById('open-boo-block').addEventListener('click', () => {
    booChoiceMenu.close();
    openBooGame();
});

booAction.addEventListener('close', () => booMusic.fadeOut());

booAction.addEventListener('cancel', event => {
    if (booBusy || (doneBoo && !doneBoo.hidden)) event.preventDefault();
});

function placeBoos() {
    const realChoices = Array.from({ length: BOO_GRID_SIZE }, (_, i) => i)
        .filter(cell => cell !== booPosition);
    booPosition = realChoices[Math.floor(Math.random() * realChoices.length)];
    const decoyCells = Array.from({ length: BOO_GRID_SIZE }, (_, i) => i)
        .filter(cell => cell !== booPosition);
    const decoyCount = 1 + Math.floor(Math.random() * booDecoys.length);

    positionBoo(booTarget, booPosition);
    booDecoys.forEach((decoy, index) => {
        decoy.hidden = index >= decoyCount;
        if (decoy.hidden) {
            if (document.activeElement === decoy) booTarget.focus({ preventScroll: true });
            return;
        }

        const pick = Math.floor(Math.random() * decoyCells.length);
        const [cell] = decoyCells.splice(pick, 1);
        positionBoo(decoy, cell);
    });
}

function positionBoo(target, cell) {
    target.style.gridRow = 1 + Math.floor(cell / 3);
    target.style.gridColumn = 1 + cell % 3;
}

function booCoinCharge(hits) {
    if (hits >= 12) return 5;
    if (hits >= 10) return 10;
    if (hits >= 5) return 15;
    return 20;
}

const booBellLaugh = preloadGameAudio(new Audio('audio/boo_laugh.mp3'));
booBellLaugh.volume = .75;

function playBooLaugh() {
    if (document.getElementById('diceAudio').muted) return;
    booBellLaugh.currentTime = 0;
    booBellLaugh.play().catch(() => {});
}

function getGameAudioContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (document.getElementById('diceAudio').muted || !AudioContext) return null;
    gameAudioContext ??= new AudioContext();
    return gameAudioContext;
}

function playSnowballSound(crash) {
    const context = getGameAudioContext();
    if (!context || context.state !== 'running') return;

    const start = context.currentTime;
    const duration = crash ? .27 : .19;
    const volume = context.createGain();
    volume.gain.setValueAtTime(.001, start);
    volume.gain.exponentialRampToValueAtTime(crash ? .48 : .32, start + .015);
    volume.gain.exponentialRampToValueAtTime(.001, start + duration);
    volume.connect(context.destination);

    if (crash) {
        const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        const impact = context.createBufferSource();
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, start);
        filter.frequency.exponentialRampToValueAtTime(180, start + duration);
        impact.buffer = buffer;
        impact.connect(filter);
        filter.connect(volume);
        impact.start(start);
    } else {
        const tone = context.createOscillator();
        tone.type = 'sine';
        tone.frequency.setValueAtTime(260, start);
        tone.frequency.exponentialRampToValueAtTime(680, start + .085);
        tone.frequency.exponentialRampToValueAtTime(420, start + duration);
        tone.connect(volume);
        tone.start(start);
        tone.stop(start + duration);
    }
}

function playBooCountdownTone(isGo = false) {
    const audio = document.getElementById('diceAudio');
    const context = getGameAudioContext();
    if (!context) return;
    const play = () => {
        if (audio.muted) return;
        const start = context.currentTime;
        const duration = isGo ? .18 : .11;
        const tone = context.createOscillator();
        const volume = context.createGain();
        tone.type = 'sine';
        tone.frequency.setValueAtTime(isGo ? 880 : 440, start);
        volume.gain.setValueAtTime(.001, start);
        volume.gain.exponentialRampToValueAtTime(.95, start + .012);
        volume.gain.exponentialRampToValueAtTime(.001, start + duration - .008);
        tone.connect(volume);
        volume.connect(context.destination);
        tone.start(start);
        tone.stop(start + duration);
    };

    if (context.state === 'running') play();
    else context.resume().then(play).catch(() => {});
}

function playBooTapSound(correct) {
    const context = getGameAudioContext();
    if (!context) return;
    const play = () => {
        if (!booDeadline || document.getElementById('diceAudio').muted) return;
        const start = context.currentTime;
        const tone = context.createOscillator();
        const volume = context.createGain();
        tone.type = correct ? 'sine' : 'triangle';
        tone.frequency.setValueAtTime(correct ? 520 : 340, start);
        tone.frequency.exponentialRampToValueAtTime(correct ? 780 : 205, start + (correct ? .055 : .065));
        volume.gain.setValueAtTime(.001, start);
        volume.gain.exponentialRampToValueAtTime(correct ? .55 : .95, start + .008);
        volume.gain.exponentialRampToValueAtTime(.001, start + (correct ? .065 : .08));
        tone.connect(volume);
        volume.connect(context.destination);
        tone.start(start);
        tone.stop(start + (correct ? .07 : .085));
    };

    if (context.state === 'running') play();
    else context.resume().then(play).catch(() => {});
}

function registerBooTap(correct) {
    if (!booDeadline || performance.now() >= booDeadline) return;
    if (correct) booHits++;
    booAction.dataset.feedback = correct ? 'hit' : 'decoy';
    playBooTapSound(correct);
    clearTimeout(booFeedbackTimer);
    booFeedbackTimer = setTimeout(() => delete booAction.dataset.feedback, 180);
    placeBoos();
}

for (const target of [booTarget, ...booDecoys]) {
    target.addEventListener('click', () => registerBooTap(target === booTarget));
    target.addEventListener('keydown', event => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
}

async function playBooRound(practice) {
    if (booBusy || !booAction.open || (!practice && startBoo.hidden)) return;
    booBusy = true;
    if (practiceBoo) practiceBoo.hidden = true;
    if (retryBoo) retryBoo.hidden = true;
    if (doneBoo) doneBoo.hidden = true;
    if (practice) booHint.hidden = false;
    startBoo.hidden = true;
    closeBoo.hidden = true;
    try {
        booHits = 0;
        booPosition = -1;
        placeBoos();
        const targets = [booTarget, ...booDecoys];
        targets.forEach(target => { target.disabled = true; });
        booBoard.hidden = false;

        for (const beat of ['5', '4', '3', '2', '1']) {
            booStatus.textContent = beat;
            playBooCountdownTone();
            await actionDelay(1000);
        }

        booStatus.textContent = 'Go!';
        playBooCountdownTone(true);
        booDeadline = performance.now() + BOO_ROUND_MS;
        targets.forEach(target => { target.disabled = false; });
        booTarget.focus({ preventScroll: true });
        const timer = setInterval(() => {
            const elapsed = BOO_ROUND_MS - (booDeadline - performance.now());
            if (elapsed < 250 || elapsed >= BOO_ROUND_MS) return;
            const count = String(1 + Math.floor(elapsed / 1000));
            if (booStatus.textContent !== count) booStatus.textContent = count;
        }, 50);

        await actionDelay(BOO_ROUND_MS);
        booDeadline = 0;
        clearInterval(timer);
        clearTimeout(booFeedbackTimer);
        delete booAction.dataset.feedback;
        targets.forEach(target => { target.disabled = true; });
        // Preserve the timer's size and position until the result replaces it.
        booBoard.style.visibility = 'hidden';
        booStatus.textContent = 'End!';
        const endPause = actionDelay(650);

        const requestedLoss = booCoinCharge(booHits);
        if (practice) {
            await endPause;
            booBoard.hidden = true;
            booHint.hidden = true;
            const feedback = { 20: 'Not great!', 15: 'Not bad!', 10: 'Good job!', 5: 'Great job!' };
            booStatus.textContent = `${feedback[requestedLoss]} Boo would take ${requestedLoss} coins.`;
            if (retryBoo && doneBoo) {
                retryBoo.hidden = false;
                doneBoo.hidden = false;
                retryBoo.focus();
            } else {
                await actionDelay(2000);
                resetBooMenu();
                practiceBoo?.focus();
            }
            return;
        }

        await Promise.all([endPause, booMusic.fadeOut()]);
        booAction.close();
        const counter = document.getElementById('coin_drop_down');
        const balance = Number(counter.value);
        const available = Math.floor(balance / BOO_COIN_STEP) * BOO_COIN_STEP;
        const loss = Math.min(requestedLoss, available);
        const reveal = {
            image: RED_COIN_ICON,
            name: balance >= requestedLoss
                ? `Boo steals ${requestedLoss} coins`
                : `Boo wants ${requestedLoss} coins. Takes ${loss}.`,
            revealDuration: 3000,
            coinLanding: true,
            redSpaceLoss: true
        };
        playBooLaugh();
        if (loss > 0) await revealCounterChange(counter, -loss, reveal);
        else await showRewardReveal(reveal);
    } finally {
        booBoard.hidden = true;
        booBoard.style.visibility = '';
        booBusy = false;
        if (!practice) document.getElementById('open-actions').focus();
    }
}

practiceBoo?.addEventListener('click', () => playBooRound(true));
retryBoo?.addEventListener('click', () => playBooRound(true));
doneBoo?.addEventListener('click', () => {
    resetBooMenu();
    practiceBoo?.focus();
});
startBoo.addEventListener('click', () => playBooRound(false));

const playerPicker = document.getElementById('active-players');
const playerOptions = document.getElementById('active-player-options');
const playerForm = playerPicker.querySelector('form');
const playerConfirm = playerForm.querySelector('button');

playerPicker.addEventListener('cancel', event => event.preventDefault());

function selectActivePlayers(requiredCharacter = null) {
    const selected = new Set(activePlayers);
    const pageCharacter = new URLSearchParams(location.search).get('character');
    if (requiredCharacter) selected.add(requiredCharacter);
    if (!selected.size && Object.hasOwn(chancePlayers, pageCharacter)) selected.add(pageCharacter);

    playerOptions.replaceChildren();
    for (const [id, player] of Object.entries(chancePlayers)) {
        const button = document.createElement('button');
        const portrait = document.createElement('img');
        button.type = 'button';
        button.disabled = id === requiredCharacter;
        portrait.src = player.image;
        portrait.alt = '';
        button.append(portrait, player.name);
        button.setAttribute('aria-pressed', String(selected.has(id)));
        button.addEventListener('click', () => {
            if (selected.has(id)) selected.delete(id);
            else selected.add(id);
            button.setAttribute('aria-pressed', String(selected.has(id)));
            playerConfirm.disabled = selected.size < 2;
        });
        playerOptions.append(button);
    }

    playerConfirm.disabled = selected.size < 2;
    playerPicker.showModal();
    return new Promise(resolve => {
        playerForm.addEventListener('submit', event => {
            event.preventDefault();
            activePlayers = [...selected];
            saveState();
            playerPicker.close();
            resolve();
        }, { once: true });
    });
}

const chanceGiftNames = {
    'Chance Ten': '10 coins',
    'Chance Twenty': '20 coins',
    'Chance Thirty': '30 coins',
    'Chance All Coins': 'all their coins',
    'Chance One Star': '1 star',
    'Chance Two Star': '2 stars',
    'Chance All Stars': 'all their stars'
};
const chanceDialog = document.getElementById('chance-time');
const chanceStatus = document.getElementById('chance-time-status');
const chanceDone = document.getElementById('chance-time-done');
const diceSound = preloadGameAudio(document.getElementById('diceAudio'));
const coinImpactAudio = preloadGameAudio(new Audio('audio/coin_sound_best.mp3'));
const booSprayAudio = preloadGameAudio(new Audio('audio/spray.mp3'));
const chanceMusic = createLoopingMusic('audio/chance_time_music.mp3');
const booMusic = createLoopingMusic('audio/boo_music.mp3');
const bowserDiceMusic = createLoopingMusic('audio/koopa_event_music.mp3');
const shopDiceMusic = createLoopingMusic('audio/shop_music.mp3');
const shyGuyMusic = createLoopingMusic('audio/shy_guy_music.mp3');
const battleMusic = createLoopingMusic('audio/battle_music.mp3');
const genieLampMusic = createLoopingMusic('audio/genie_lamp_music.mp3');
const blueLampMusic = createLoopingMusic('audio/blue_lamp_music.mp3');
const snowballMusic = createLoopingMusic('audio/snow_ball_game.mp3');
const mrBlizzardMusic = createLoopingMusic('audio/chilly_waters_music.mp3');

// Give each music track a shared mute setting and a cancellable fade before it stops.
function createLoopingMusic(path) {
    const audio = preloadGameAudio(new Audio(path));
    audio.loop = true;
    const volume = .55;
    let gain;
    let fade;

    diceSound.addEventListener('volumechange', () => {
        audio.muted = diceSound.muted;
    });

    function setVolume(value) {
        if (gain) gain.gain.value = value;
        else audio.volume = value;
    }

    return {
        get playing() {
            return !audio.paused && !fade;
        },
        start() {
            fade?.finish();
            audio.muted = diceSound.muted;
            // Keep direct audio playback when opening the game from disk.
            const context = location.protocol === 'file:' ? null : getGameAudioContext();
            if (context && !gain) {
                gain = context.createGain();
                context.createMediaElementSource(audio).connect(gain).connect(context.destination);
                audio.volume = 1;
            }
            if (context?.state === 'suspended') context.resume().catch(() => {});
            setVolume(volume);
            audio.currentTime = 0;
            audio.play().catch(() => {});
        },
        fadeOut() {
            if (fade) return fade.done;
            if (audio.paused) return Promise.resolve();
            const start = performance.now();
            let resolve;
            const done = new Promise(finish => { resolve = finish; });
            const timer = setInterval(() => {
                const remaining = Math.max(0, 1 - (performance.now() - start) / 700);
                setVolume(volume * remaining);
                if (remaining === 0) fade.finish();
            }, 25);
            fade = {
                done,
                finish() {
                    clearInterval(timer);
                    audio.pause();
                    fade = null;
                    resolve();
                }
            };
            return done;
        }
    };
}

const chanceReels = Array.from(chanceDialog.querySelectorAll('.chance-reel'));

chanceDialog.addEventListener('cancel', event => event.preventDefault());

function spinChanceReel(reel, entries, status = chanceStatus) {
    const button = reel.querySelector('button');
    const image = button.querySelector('img');
    const result = reel.querySelector('.chance-reel-result');
    const order = [...entries];
    for (let index = order.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [order[index], order[swap]] = [order[swap], order[index]];
    }

    let face = 0;
    button.disabled = false;
    image.hidden = false;
    image.src = order[face].image;
    status.textContent = `Tap to stop the ${reel.dataset.role} reel.`;
    button.focus({ preventScroll: true });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer;
    function showNextFace() {
        timer = setTimeout(() => {
            if (reel.dataset.role === 'gift') {
                // Sample every other face uniformly without repeating the current gift.
                const next = Math.floor(Math.random() * (order.length - 1));
                face = next >= face ? next + 1 : next;
            } else {
                face = (face + 1) % order.length;
            }
            image.src = order[face].image;
            showNextFace();
        }, order[face].displayMs ?? 90);
    }
    if (!reducedMotion && order.length > 1) showNextFace();

    return new Promise(resolve => {
        button.addEventListener('click', () => {
            clearTimeout(timer);
            const entry = order[face];
            button.disabled = true;
            reel.classList.add('is-locked');
            result.textContent = entry.name;
            resolve(entry);
        }, { once: true });
    });
}

async function playChanceTime() {
    chanceMusic.start();
    try {
        await runChanceTime();
    } finally {
        chanceMusic.fadeOut();
    }
}

async function runChanceTime() {
    if (activePlayers.length < 2) await selectActivePlayers();
    const players = activePlayers.map(id => chancePlayers[id]);
    const gifts = chanceDice.map(id => ({
        name: chanceGiftNames[id],
        image: chanceDiceImages[id],
        displayMs: id === 'Chance All Stars' ? 20 : 75
    }));

    for (const reel of chanceReels) {
        reel.classList.remove('is-locked');
        reel.querySelector('img').hidden = true;
        reel.querySelector('button').disabled = true;
        reel.querySelector('.chance-reel-result').textContent = '';
    }
    chanceDone.hidden = true;
    chanceDialog.showModal();

    const giver = await spinChanceReel(chanceReels[0], players);
    const gift = await spinChanceReel(chanceReels[1], gifts);
    const receiver = await spinChanceReel(chanceReels[2], players.filter(player => player !== giver));

    chanceStatus.textContent = `${giver.name} gives ${receiver.name} ${gift.name}. Make the transfer manually.`;
    chanceDone.hidden = false;
    chanceDone.focus({ preventScroll: true });

    await new Promise(resolve => {
        chanceDone.addEventListener('click', () => {
            chanceDialog.close();
            resolve();
        }, { once: true });
    });
}

async function useWarpBlock(dialog, slot) {
    const pageCharacter = new URLSearchParams(location.search).get('character');
    const ownCharacter = Object.hasOwn(chancePlayers, pageCharacter) ? pageCharacter : 'mario';
    await selectActivePlayers(ownCharacter);
    const opponents = activePlayers.filter(id => id !== ownCharacter).map(id => chancePlayers[id]);

    const reel = dialog.querySelector('.chance-reel');
    const status = document.getElementById('warp-block-status');
    const done = document.getElementById('done-warp-block');
    const preventDismiss = event => event.preventDefault();

    setSlotItem(slot, 'Item');
    saveState();
    reel.classList.remove('is-locked');
    reel.querySelector('.chance-reel-result').textContent = '';
    status.textContent = '';
    done.hidden = true;
    dialog.addEventListener('cancel', preventDismiss);
    dialog.showModal();

    try {
        const target = await spinChanceReel(reel, opponents, status);
        status.textContent = `Switch spaces with ${target.name}.`;
        done.hidden = false;
        done.focus();
        await new Promise(resolve => done.addEventListener('click', resolve, { once: true }));
    } finally {
        dialog.removeEventListener('cancel', preventDismiss);
        dialog.close();
        slot.focus();
    }
}

const COIN_WHEEL_STEP = 5;
const bankPayout = document.getElementById('bank-payout');
const bankWheel = document.getElementById('bank-coin-wheel');
let bankSelector;

function setupCoinWheel(wheel, first, last, signal, defaultAmount = COIN_WHEEL_STEP) {
    const amounts = [];
    for (let amount = first; amount <= last; amount += COIN_WHEEL_STEP) amounts.push(amount);
    const defaultIndex = Math.round((defaultAmount - first) / COIN_WHEEL_STEP);
    return setupNumberWheel(wheel, amounts, defaultIndex, signal);
}

// Build a scrollable number picker whose centered row is the selected value.
// A caller can abort the event listeners when a temporary picker closes.
function setupNumberWheel(wheel, amounts, defaultIndex, signal) {
    const options = document.createDocumentFragment();
    for (const [index, amount] of amounts.entries()) {
        const option = document.createElement('div');
        option.id = `${wheel.id}-amount-${amount}`;
        option.dataset.index = index;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = amount;
        options.append(option);
    }
    wheel.replaceChildren(options);
    const lastIndex = wheel.children.length - 1;
    let selectedIndex = 0;

    const boundIndex = index => Math.max(0, Math.min(lastIndex, index));
    const rowHeight = () => wheel.firstElementChild.getBoundingClientRect().height;
    const centeredIndex = () => boundIndex(Math.round(wheel.scrollTop / rowHeight()));

    function updateSelection(index) {
        wheel.children[selectedIndex].setAttribute('aria-selected', 'false');
        const option = wheel.children[index];
        option.setAttribute('aria-selected', 'true');
        wheel.setAttribute('aria-activedescendant', option.id);
        selectedIndex = index;
    }

    function scrollToRow(index) {
        wheel.scrollTop = index * rowHeight();
        updateSelection(index);
    }

    wheel.addEventListener('scroll', () => {
        if (rowHeight() > 0) updateSelection(centeredIndex());
    }, { passive: true, signal });
    wheel.addEventListener('click', event => {
        const option = event.target.closest('[role="option"]');
        if (option) scrollToRow(Number(option.dataset.index));
    }, { signal });
    wheel.addEventListener('keydown', event => {
        const offsets = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
        let index;
        if (event.key === 'Home') index = 0;
        else if (event.key === 'End') index = lastIndex;
        else if (Object.hasOwn(offsets, event.key)) {
            index = boundIndex(centeredIndex() + offsets[event.key]);
        } else return;
        event.preventDefault();
        scrollToRow(index);
    }, { signal });

    const reset = () => scrollToRow(boundIndex(defaultIndex));

    reset();
    return {
        read: () => amounts[centeredIndex()],
        reset
    };
}

bankPayout.addEventListener('cancel', event => event.preventDefault());

const gameWinDialog = document.getElementById('game-win');
const gameWinQuestion = document.getElementById('game-win-question');
const gameWinPayout = document.getElementById('game-win-payout');
const gameWinWheel = document.getElementById('game-win-coins');
let gameWinSelector;

document.getElementById('open-game-win').addEventListener('click', () => {
    actionsMenu.close();
    gameWinQuestion.hidden = false;
    gameWinPayout.hidden = true;
    gameWinDialog.showModal();
});

document.getElementById('game-win-yes').addEventListener('click', () => {
    gameWinQuestion.hidden = true;
    gameWinPayout.hidden = false;
    gameWinSelector ??= setupCoinWheel(gameWinWheel, 0, MAX_COINS, undefined, 10);
    gameWinSelector.reset();
    gameWinWheel.focus();
});

gameWinPayout.addEventListener('submit', async event => {
    if (event.submitter?.value !== 'win') return;
    event.preventDefault();
    if (!gameWinDialog.open || gameWinPayout.hidden || rewardRollPending) return;

    const counter = document.getElementById('coin_drop_down');
    const amount = Math.min(gameWinSelector.read(), MAX_COINS - Number(counter.value));
    gameWinDialog.close();
    rewardRollPending = true;
    try {
        if (amount > 0) await revealLandingCoins(counter, amount);
        minigameWins++;
        saveState();
    } finally {
        rewardRollPending = false;
    }
});

const bonusStarsDialog = document.getElementById('bonus-stars');
const bonusStarsInstructions = document.getElementById('bonus-star-instructions');
const drawBonusStars = document.getElementById('draw-bonus-stars');
const bonusStarTotals = document.getElementById('bonus-star-totals');

document.getElementById('open-bonus-stars').addEventListener('click', () => {
    bonusStarsInstructions.textContent = 'Tap the star to randomly draw three Bonus Stars.';
    drawBonusStars.hidden = false;
    bonusStarTotals.hidden = true;
    bonusStarTotals.replaceChildren();
    actionsMenu.close();
    bonusStarsDialog.showModal();
    drawBonusStars.focus();
});

drawBonusStars.addEventListener('click', () => {
    if (!bonusStarsDialog.open || drawBonusStars.hidden) return;
    const currentCoins = Number(document.getElementById('coin_drop_down').value);
    const totals = [
        ['Most Spaces Moved', totalMoves, 'spaces-moved'],
        ['Most Blue Spaces', blueSpacesCount, 'blue-spaces'],
        ['Most Red Spaces', redSpacesCount, 'red-spaces'],
        ['Most Event Spaces', eventSpacesCount, 'event-spaces'],
        ['Most Item Spaces', countItemSpaces(), 'item-spaces'],
        ['Most Minigames Won', minigameWins, 'minigame-wins'],
        ['Most Coins (peak balance)', Math.max(peakCoins, currentCoins), 'most-coins'],
        ['Least Coins (ending balance)', currentCoins, 'least-coins'],
        ['Most Items Gained', itemsGained, 'items-gained']
    ];
    const drawn = Array.from({ length: 3 }, () =>
        totals.splice(Math.floor(Math.random() * totals.length), 1)[0]
    );
    bonusStarTotals.replaceChildren(...drawn.map(([label, value, icon]) => {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        const image = document.createElement('img');
        const count = document.createElement('dd');
        image.src = `images/bonus-stars/${icon}.png`;
        image.alt = '';
        name.append(image, label);
        count.textContent = value;
        row.append(name, count);
        return row;
    }));
    drawBonusStars.hidden = true;
    bonusStarTotals.hidden = false;
    bonusStarsInstructions.textContent = 'Compare your totals for these three awards with the other players.';
    bonusStarsDialog.querySelector('form button').focus();
});

async function collectBankCoins() {
    const amount = await askBankPayout();
    if (amount > 0) await revealLandingCoins(document.getElementById('coin_drop_down'), amount);
}

function askBankPayout() {
    bankPayout.showModal();
    bankSelector ??= setupCoinWheel(bankWheel, 0, MAX_COINS);
    bankSelector.reset();
    return new Promise(resolve => {
        bankPayout.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            const amount = bankSelector.read();
            bankPayout.close();
            resolve(amount);
        }, { once: true });
    });
}

function rollMoveDice() {
    rollMovementDice(10, value => moveDiceImages[value]);
}

function updateStats() {
    // Log the selected space to the console
    console.log('Selected Space:', selectedSpace);

    // Increment the count based on the selected space and adjust for the current turn
    switch (selectedSpace) {
        case 'blue': blueSpacesCount ++; break;
        case 'red': redSpacesCount ++; break;
        case 'event': eventSpacesCount ++; break;
        case 'lucky': luckySpacesCount ++; break;
        case 'item': itemSpacesCount ++; break;
        case 'bowser': bowserSpacesCount ++; break;
        case 'gameguy': gameguySpacesCount ++; break;
        case 'battle': battleSpacesCount ++; break;
        case 'bank': bankSpacesCount ++; break;
        case 'chance': chanceSpacesCount ++; break;            
    }

    // Update the selected space image
    const container = document.getElementById('selected-space-container');
    container.innerHTML = ''; // Clear any existing image
    const img = document.createElement('img');
    img.src = `images/spaces/spaces_${selectedSpace}.png`; // Dynamically set based on selected space
    img.alt = `${selectedSpace} Space`;
    container.appendChild(img);

    // Display the updated counts on the stats page
    updateStatsOnPage();
    saveState(); // persist after stats update
}

const spaceImages = [
    'blue', 'red', 'event', 'lucky', 'item',
    'bowser', 'gameguy', 'battle', 'star',
    'bank', 'chance'
].map(type => `images/spaces/spaces_${type}.png`);


function countItemSpaces() {
    return itemSpacesCount + luckySpacesCount + itemSpacesAdjustment;
}

function updateStatsOnPage() {
    const counts = {
        'blue-spaces-count': blueSpacesCount,
        'red-spaces-count': redSpacesCount,
        'event-spaces-count': eventSpacesCount,
        'combined-item-spaces-count': countItemSpaces(),
        'coins-gained-count': coinsGained,
        'coins-lost-count': coinsLost,
        'current-coins-count': Number(document.getElementById('coin_drop_down').value),
        'lucky-spaces-count': luckySpacesCount,
        'item-spaces-count': itemSpacesCount,
        'bowser-spaces-count': bowserSpacesCount,
        'gameguy-spaces-count': gameguySpacesCount,
        'battle-spaces-count': battleSpacesCount,
        'bank-spaces-count': bankSpacesCount,
        'chance-spaces-count': chanceSpacesCount,
        'minigame-wins-count': minigameWins,
        'items-gained-count': itemsGained,
        'peak-coins-count': peakCoins
    };
    for (const [id, count] of Object.entries(counts)) {
        const element = document.getElementById(id);
        if (element) element.textContent = count;
    }
}

//Event listener for DOMContentLoaded
document.addEventListener('DOMContentLoaded', function(event) {
    event.stopPropagation();
});

function rollCharacter() {
    shakeDice();
    setTimeout(function () {
        const characters = ['boo', 'yoshi', 'peach', 'bobomb', 'rosalina'];
        //const characters = ['boo', 'yoshi', 'drybones', 'bobomb', 'rosalina', 'cattoad'];
        const randomCharacter = characters[Math.floor(Math.random() * characters.length)];
        // Set the character image source
        document.querySelector("#die-0").setAttribute("src", characterDiceImages[randomCharacter]);
        // Make the dice image visible
        document.querySelector("#die-0").style.visibility = "visible";
    }, 1250);
}

function rollLuckySpace() {
    rollItemOrCoinDice(diceLucky, diceLuckySpaceImages, luckyCoinAmounts, shopDiceMusic);
}

function rollItemOrCoinDice(outcomes, images, coinAmounts = {}, music = null) {
    if (rewardRollPending || abilityReveal.open || diceEvent.open) return;

    rewardRollPending = true;
    if (music && !music.playing) music.start();
    shakeDice();
    setTimeout(async () => {
        try {
            const result = outcomes[Math.floor(Math.random() * outcomes.length)];
            const image = images[result];
            const die = document.getElementById('die-0');
            die.src = image;
            die.style.visibility = 'visible';

            const amount = coinAmounts[result];
            if (amount !== undefined) {
                await revealCounterChange(document.getElementById('coin_drop_down'), amount, {
                    image,
                    name: `+${amount} Coins`
                });
                return;
            }

            // The Bowser Shop face uses a different name for the inventory item.
            const item = result === 'Cursed Mushroom' ? 'Poison Mushroom' : result;
            await revealItemReward(item, { image, name: result });
        } finally {
            music?.fadeOut();
            rewardRollPending = false;
        }
    }, 1250);
}

function rollToadShopDice() {
    rollItemOrCoinDice(toadShopDice, diceToadShopImages, undefined, shopDiceMusic);
}

function rollBowserShopDice() {
    rollItemOrCoinDice(bowserShopDice, diceBowserShopImages, undefined, shopDiceMusic);
}

function rollCursedDice() {
    rollMovementDice(3, value => cursedDiceImages[value - 1]);
}

const bowserCounterChanges = {
    'Minus 10 Coins': ['coin_drop_down', -10],
    'Minus 20 Coins': ['coin_drop_down', -20],
    'Minus 50 Coins': ['coin_drop_down', -50],
    'Minus 75 Coins': ['coin_drop_down', -75],
    'Minus 100 Coins': ['coin_drop_down', -100],
    'Plus 500 Coins': ['coin_drop_down', 500],
    'Minus 1 Star': ['star_drop_down', -1],
    'Minus 2 Star': ['star_drop_down', -2],
    'Minus 3 Star': ['star_drop_down', -3]
};

const bowserEvents = {
    'Minus All Coins': {
        name: 'Bowser Anarchy',
        description: 'All players lose all of their coins.'
    },
    'Bowser Revolution': {
        name: 'Bowser Revolution',
        description: 'All players pool their coins. Bowser will re-distribute them evenly.'
    }
};

const diceEvent = document.getElementById('dice-event');
// Guards asynchronous rewards and counter updates against repeated clicks or overlapping rolls.
let rewardRollPending = false;

diceEvent.addEventListener('click', event => {
    if (event.target === diceEvent) {
        const { left, right, top, bottom } = diceEvent.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right ||
            event.clientY < top || event.clientY > bottom) return;
    }
    diceEvent.close();
});
diceEvent.addEventListener('cancel', event => event.preventDefault());
diceEvent.addEventListener('close', () => bowserDiceMusic.fadeOut());

function showDiceEvent(image, { name, description }) {
    document.getElementById('dice-event-image').src = image;
    document.getElementById('dice-event-title').textContent = name;
    document.getElementById('dice-event-description').textContent = description;
    diceEvent.showModal();
}

function rollBowserOutcome(outcomes, images) {
    if (rewardRollPending || abilityReveal.open || diceEvent.open) return;

    if (selectedAbility === 'bowser-immunization') {
        showDiceEvent('images/abilities/bowser-immunization.png', {
            name: 'Bowser Immunization',
            description: "You're immune to Bowser. You can't roll Bowser Dice or Bowser Fury Dice."
        });
        return;
    }

    rewardRollPending = true;
    if (!bowserDiceMusic.playing) bowserDiceMusic.start();
    shakeDice();
    setTimeout(async () => {
        try {
            const result = getRandomItemWithWeightedProbability(outcomes);
            const image = images[result];
            const die = document.getElementById('die-0');
            die.src = image;
            die.style.visibility = 'visible';

            const event = bowserEvents[result];
            if (event) {
                showDiceEvent(image, event);
                return;
            }

            const [counterId, amount] = bowserCounterChanges[result];
            const counter = document.getElementById(counterId);
            const unit = counterId === 'coin_drop_down' ? 'Coins' : amount === -1 ? 'Star' : 'Stars';
            await revealCounterChange(counter, amount, {
                image,
                name: `${amount > 0 ? '+' : '\u2212'}${Math.abs(amount)} ${unit}`,
                redSpaceLoss: amount < 0,
                onSettle: () => bowserDiceMusic.fadeOut()
            });
        } finally {
            if (!diceEvent.open) bowserDiceMusic.fadeOut();
            rewardRollPending = false;
        }
    }, 1250);
}

function rollBowserDice() {
    rollBowserOutcome(bowserDice, bowserDiceImages);
}

function rollBowserFuryDice() {
    rollBowserOutcome(bowserFuryDice, bowserFuryDiceImages);
}

function rollBlockDice() {
    shakeDice();
    setTimeout(function () {
        let selectedBlock = getRandomItemWithWeightedProbability(blockDice);
        console.log(selectedBlock);
        // Set the dice image source
        document.querySelector("#die-0").setAttribute("src", blockDiceImages[selectedBlock]);
        // Make the dice image visible
        document.querySelector("#die-0").style.visibility = "visible";
    }, 1250);
}

function rollMiniDice() {
    rollMovementDice(6, value => miniDiceImages[value - 1]);
}

function splitBattlePot(total) {
    const first = Math.round(total * .8 / COIN_WHEEL_STEP) * COIN_WHEEL_STEP;
    return { first, second: total - first };
}

function showBattlePayout(image, contribution) {
    const dialog = document.getElementById('battle-payout');
    const face = document.getElementById('battle-payout-face');
    const instructions = document.getElementById('battle-payout-instructions');
    const wheel = document.getElementById('battle-coin-wheel');
    const result = document.getElementById('battle-payout-result');
    const next = document.getElementById('battle-payout-next');
    const done = document.getElementById('battle-payout-done');
    const handlers = new AbortController();
    const listen = { signal: handlers.signal };

    face.src = image;
    face.alt = `Battle Dice rolled ${contribution} coins`;
    instructions.textContent = `Have each player subtract ${contribution} coins from their total, then select the combined amount they contributed.`;
    wheel.hidden = false;
    next.hidden = false;
    done.hidden = true;
    result.textContent = '';
    dialog.addEventListener('cancel', event => event.preventDefault(), listen);
    dialog.showModal();

    const pot = setupCoinWheel(wheel, 0, contribution * Object.keys(chancePlayers).length, handlers.signal);
    next.addEventListener('click', () => {
        const total = pot.read();
        const { first, second } = splitBattlePot(total);
        instructions.textContent = '';
        const payouts = [['Battle Pot', total], ['1st Place', first], ['2nd Place', second]];
        payouts.forEach(([label, coins], index) => {
            const heading = document.createElement('strong');
            heading.textContent = `${label}: `;
            if (index > 0) result.append(document.createElement('br'));
            result.append(heading, `${coins} coins`);
        });
        wheel.hidden = true;
        next.hidden = true;
        done.hidden = false;
        done.focus();
    }, listen);

    return new Promise(resolve => {
        dialog.addEventListener('close', () => {
            handlers.abort();
            resolve();
        }, { once: true });
    });
}

function rollBattleDice() {
    if (rewardRollPending) return;
    rewardRollPending = true;
    if (!battleMusic.playing) battleMusic.start();
    shakeDice();
    setTimeout(async () => {
        try {
            const index = Math.floor(Math.random() * battleDice.length);
            const image = battleDiceImages[battleDice[index]];
            const die = document.getElementById('die-0');
            die.src = image;
            die.style.visibility = 'visible';
            await showBattlePayout(image, (index + 1) * COIN_WHEEL_STEP);
        } finally {
            battleMusic.fadeOut();
            rewardRollPending = false;
        }
    }, 1250);
}

function rollChanceDice() {
    shakeDice();
    setTimeout(function () {
        let randomIndex = Math.floor(Math.random() * chanceDice.length);
        let selectedChance = chanceDice[randomIndex];
        console.log(selectedChance);
        // Set the dice image source
        document.querySelector("#die-0").setAttribute("src", chanceDiceImages[selectedChance]);
        // Make the dice image visible
        document.querySelector("#die-0").style.visibility = "visible";
    }, 1250);
}

const abilities = {
    'coupon-clipper': {
        name: 'Coupon Clipper',
        description: 'All shop items are half off, with a minimum price of 5 coins.'
    },
    'locksmith': {
        name: 'Locksmith',
        description: 'Pass through gates without a key.'
    },
    'world-traveler': {
        name: 'World Traveler',
        description: 'Collect 20 coins whenever you land on or pass space #1.'
    },
    'online-shopper': {
        name: 'Online Shopper',
        description: 'Order a shop item from anywhere during your turn for 5 coins above its normal price.'
    },
    'ghost-whisperer': {
        name: 'Ghost Whisperer',
        description: 'Boo is your friend and will never steal from you.'
    },
    'bowser-immunization': {
        name: 'Bowser Immunization',
        description: 'Ignore Bowser and Bowser Fury Spaces when you land on them. You are also immune to effects when another player lands on a Bowser Space. You cannot opt out of this immunity.'
    },
    'bank-robber': {
        name: 'Bank Robber',
        description: 'Gain 10 coins from the bank whenever you pass a Bank Space, even if the bank is empty.'
    },
    'color-blind': {
        name: 'Color Blind',
        description: 'Treat all Red Spaces as Blue Spaces.'
    },
    'marathon-runner': {
        name: 'Marathon Runner',
        description: 'You may add 2 to your Move Dice rolls. These extra spaces do not count toward your end-of-game movement total.'
    },
    'participation-trophy': {
        name: 'Participation Trophy',
        description: 'Earn exactly 5 coins per minigame, win or lose. In coin-based minigames, keep what you collect instead.'
    },
    'reversal': {
        name: 'Reversal',
        description: 'At the start of each turn, choose whether to move forward or backward.'
    },
    'skipper': {
        name: 'Skipper',
        description: 'Skip a turn and roll twice on your next turn.'
    }
};

const abilitySlot = document.getElementById('ability-slot');
const abilityReveal = document.getElementById('ability-reveal');
const abilityRevealImage = document.getElementById('ability-reveal-image');
const abilityRevealName = document.getElementById('ability-reveal-name');
const abilityDetails = document.getElementById('ability-details');

function renderAbilitySlot() {
    const image = abilitySlot.querySelector('img');
    const ability = abilities[selectedAbility];
    image.src = `images/abilities/${selectedAbility ?? 'ability-default'}.png`;
    const skipperReady = selectedAbility === 'skipper' && skipperFirstRoll !== null;
    abilitySlot.classList.toggle('is-skipper-ready', skipperReady);
    const label = ability ? `Ability: ${ability.name}` : 'Roll a random ability';
    abilitySlot.setAttribute('aria-label', skipperReady ? `${label}, active` : label);
}

// Start loading game artwork as soon as the asset tables are available.
const gameImageSources = new Set([
    COIN_ICON,
    RED_COIN_ICON,
    ...Object.values(defaultImages),
    ...moveDiceImages,
    ...extendedDiceImages,
    ...cursedDiceImages,
    ...miniDiceImages,
    ...Object.values(diceLuckySpaceImages),
    ...Object.values(characterDiceImages),
    ...Object.values(diceToadShopImages),
    ...Object.values(diceBowserShopImages),
    ...Object.values(bowserDiceImages),
    ...Object.values(bowserFuryDiceImages),
    ...Object.values(blockDiceImages),
    ...Object.values(chanceDiceImages),
    ...Object.values(chancePlayers).map(player => player.image),
    ...Object.values(battleDiceImages),
    ...Object.values(itemImages),
    'images/items/lamp_blue_blank.png',
    BOO_BELL_GHOST_IMAGE,
    ...spaceImages,
    ...movementBadgeImages.slice(1),
    ...Object.keys(abilities).map(id => `images/abilities/${id}.png`),
    'images/abilities/ability-default.png',
    'images/hidden_block_default.png',
    'images/transparent_drop_down_arrow.png',
]);

// Keep the image objects alive so later interactions can reuse the warmed assets.
const preloadedGameImages = Array.from(gameImageSources, source => {
    const image = new Image();
    image.src = source;
    return image;
});

abilityReveal.addEventListener('cancel', event => event.preventDefault());

// Add a dropdown option when restoring or applying a value outside the predefined list.
function setCounterValue(counter, value) {
    const label = String(value);
    if (![...counter.options].some(option => option.value === label)) {
        counter.add(new Option(label, label));
    }
    counter.value = label;
}

function updateCounterBy(counter, amount) {
    const max = counter.id === 'coin_drop_down' ? MAX_COINS : Infinity;
    setCounterValue(counter, Math.min(max, Math.max(0, Number(counter.value) + amount)));
    saveState();
}

// Finish the reward animation before committing the coin or star change.
async function revealCounterChange(counter, amount, reveal) {
    await showRewardReveal({ ...reveal, destination: counter });

    if (counter.id === 'coin_drop_down' && !diceSound.muted) {
        coinImpactAudio.currentTime = 0;
        coinImpactAudio.play().catch(() => {});
    }
    updateCounterBy(counter, amount);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        counter.animate([
            { backgroundColor: 'transparent' },
            reveal.redSpaceLoss ? { backgroundColor: '#b42332', color: '#fff', offset: .25 }
                : { backgroundColor: amount < 0 ? '#ff918b' : '#ffd454', offset: .35 },
            { backgroundColor: 'transparent' }
        ], { duration: 640, easing: 'ease-out' });
    }
}

async function revealHiddenBlockReward(origin) {
    if (abilityReveal.open) return;

    const reward = getRandomItemWithWeightedProbability(blockDice);
    const isStar = reward === 'Star';
    const isCoins = reward === 'Twenty Coins';
    const counter = isStar || isCoins
        ? document.getElementById(isStar ? 'star_drop_down' : 'coin_drop_down')
        : null;
    if (counter) {
        await revealCounterChange(counter, isStar ? 1 : 20, {
            image: blockDiceImages[reward],
            name: isStar ? '+1 Star' : '+20 Coins',
            origin
        });
        return;
    }

    await revealItemReward(reward, { image: blockDiceImages[reward], name: reward, origin });
}

// Find or confirm an inventory slot before charging for a shop item, then reveal and store it.
async function revealItemReward(item, reveal, price = 0, preferredSlot = null) {
    let slot = preferredSlot ?? itemSlots.find(itemSlot => itemSlot.dataset.item === 'Item');

    if (price > 0) {
        if (!slot) {
            const art = abilityRevealImage.closest('.ability-reveal-art');
            art.hidden = true;
            abilityRevealName.textContent = 'Choose an item to replace';
            abilityReveal.showModal();
            try {
                slot = await chooseItemToReplace();
            } finally {
                abilityReveal.close();
                art.hidden = false;
            }
        }
        const counter = document.getElementById('coin_drop_down');
        if (!slot || Number(counter.value) < price) return;
        await revealLandingCoins(counter, -price);
    }

    await showRewardReveal({
        ...reveal,
        destination: slot?.querySelector('img'),
        chooseDestination: slot ? null : async () => {
            slot = await chooseItemToReplace();
            return slot?.querySelector('img');
        }
    });

    if (slot) {
        setSlotItem(slot, item);
        itemsGained++;
        saveState();
    }
}

async function revealRandomAbility() {
    if (abilityReveal.open) return;

    const choices = Object.keys(abilities).filter(id => id !== selectedAbility);
    selectedAbility = choices[Math.floor(Math.random() * choices.length)];
    saveState();

    try {
        await showRewardReveal({
            image: `images/abilities/${selectedAbility}.png`,
            name: abilities[selectedAbility].name,
            destination: abilitySlot.querySelector('img')
        });
    } finally {
        renderAbilitySlot();
        abilitySlot.focus();
    }
}

// Wait for the player to pick a full inventory slot or cancel the replacement.
function chooseItemToReplace() {
    const menu = document.getElementById('reward-swap');
    const options = document.getElementById('reward-swap-options');
    const keep = document.getElementById('keep-current-items');

    return new Promise(resolve => {
        function finish(slot) {
            menu.hidden = true;
            keep.onclick = null;
            options.replaceChildren();
            resolve(slot);
        }

        itemSlots.forEach((slot, index) => {
            const item = slot.dataset.item;
            const button = document.createElement('button');
            const image = document.createElement('img');
            button.type = 'button';
            button.setAttribute('aria-label', `Replace ${item} in slot ${index + 1}`);
            image.src = itemImages[item];
            image.alt = '';
            button.append(image, item);
            button.addEventListener('click', () => finish(slot));
            options.append(button);
        });

        keep.onclick = () => finish(null);
        menu.hidden = false;
        keep.focus({ preventScroll: true });
    });
}

// Shared reward overlay: reveal the art, resolve its destination, and animate it into place.
// Callers decide how and when to apply the actual reward.
async function showRewardReveal({ image, name, destination, origin, chooseDestination, onSettle, revealDuration = 3000, coinLanding = false, redSpaceLoss = false, fromItemBag = false, movementBoost = false, largeBoo = false }) {
    abilityRevealImage.style.visibility = 'hidden';
    abilityRevealImage.src = image;
    abilityRevealName.textContent = name;
    abilityReveal.classList.toggle('is-hidden-block-reward', Boolean(origin) && !fromItemBag && !movementBoost);
    abilityReveal.classList.toggle('is-item-bag-reward', fromItemBag);
    abilityReveal.classList.toggle('is-movement-boost', movementBoost);
    abilityReveal.classList.toggle('is-coin-landing', coinLanding);
    abilityReveal.classList.toggle('is-red-space-loss', redSpaceLoss);
    abilityReveal.classList.toggle('is-large-boo', largeBoo);
    abilityReveal.style.setProperty('--reward-ray-duration', `${revealDuration}ms`);
    abilityReveal.showModal();

    const rect = abilityRevealImage.getBoundingClientRect();
    abilityReveal.style.setProperty('--ray-origin-y', `${(rect.top + rect.height / 2) / window.innerHeight * 100}%`);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flight;
    try {
        // A reused image element can still display its previous frame while decoding.
        try {
            await abilityRevealImage.decode();
            abilityRevealImage.style.visibility = '';
        } catch (error) {
            console.warn('Reward image could not be decoded:', image, error);
        }
        abilityReveal.classList.add('has-fullscreen-rays');

        if (reducedMotion) {
            if (!chooseDestination) await new Promise(resolve => setTimeout(resolve, 1000));
        } else {
            const start = abilityRevealImage.getBoundingClientRect();
            const initialTransform = origin
                ? `translate(${origin.x - start.left - start.width / 2}px, ${origin.y - start.top - start.height / 2}px) scale(${origin.width / start.width * (movementBoost ? .45 : .85)})`
                : 'scale(.4)';
            await abilityRevealImage.animate([
                { transform: initialTransform },
                { transform: 'scale(1)', offset: movementBoost && origin ? .45 : origin ? .24 : coinLanding ? .3 : .8 },
                { transform: 'scale(1)' }
            ], { duration: revealDuration, easing: 'ease-out' }).finished;
        }

        if (chooseDestination) destination = await chooseDestination();
        if (!destination) return;
        onSettle?.();
        if (reducedMotion) return;

        const start = abilityRevealImage.getBoundingClientRect();
        const end = destination.getBoundingClientRect();
        const x = end.left + end.width / 2 - start.left - start.width / 2;
        const y = end.top + end.height / 2 - start.top - start.height / 2;

        abilityReveal.classList.add('is-settling');
        flight = abilityRevealImage.animate([
            { transform: 'none' },
            { transform: `translate(${x}px, ${y}px) scale(${Math.min(end.width, end.height) / start.width})` }
        ], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
        await flight.finished;
    } finally {
        abilityReveal.close();
        abilityReveal.classList.remove('is-settling', 'is-hidden-block-reward', 'is-coin-landing', 'has-fullscreen-rays', 'is-red-space-loss', 'is-item-bag-reward', 'is-movement-boost', 'is-large-boo');
        flight?.cancel();
        abilityRevealImage.removeAttribute('src');
        abilityRevealImage.style.visibility = '';
    }
}

abilitySlot.addEventListener('click', () => {
    if (rewardRollPending) return;
    if (!selectedAbility) {
        revealRandomAbility();
        return;
    }

    const ability = abilities[selectedAbility];
    document.getElementById('ability-name').textContent = ability.name;
    document.getElementById('ability-description').textContent = ability.description;
    document.getElementById('use-online-shopper').hidden = selectedAbility !== 'online-shopper';
    const useSkipper = document.getElementById('use-skipper');
    useSkipper.hidden = selectedAbility !== 'skipper';
    useSkipper.disabled = skipperFirstRoll !== null || currentTurn > MAX_TURNS - 2 || movementPending;
    if (selectedAbility === 'skipper' && currentTurn > MAX_TURNS - 2) {
        document.getElementById('ability-description').textContent = 'Skipper needs two turns remaining.';
    }
    abilityDetails.showModal();
});

document.getElementById('use-skipper').addEventListener('click', () => {
    if (selectedAbility !== 'skipper' || skipperFirstRoll !== null || movementPending ||
        rewardRollPending || currentTurn > MAX_TURNS - 2) return;
    skipperFirstRoll = 0;
    renderSkipperStatus();
    saveState();
    abilityDetails.close();
});

document.getElementById('change-ability').addEventListener('click', () => {
    abilityDetails.close();
    revealRandomAbility();
});

const dicePicker = document.getElementById('dice-picker');
const diceOptions = document.getElementById('dice-options');
// Legacy dice remain available in code but are paused in the manual picker.
const diceChoices = {
    move: 'Move Dice',
    cursed: 'Cursed Dice',
    mini: 'Mini Dice',
    lucky: 'Lucky Dice',
    toadShop: 'Toad Shop Dice',
    bowserShop: 'Bowser Shop Dice',
    bowser: 'Bowser Dice',
    bowserFury: 'Bowser Fury Dice',
    battle: 'Battle Dice',
    // character: 'Character Dice',
    // block: 'Hidden Block Dice',
    // chance: 'Chance Dice',
};

// With a Custom Mushroom slot, show movement numbers instead of dice types.
function openDicePicker(slot = null) {
    const choosingMovement = slot !== null;
    const title = document.getElementById('dice-picker-title');
    title.textContent = choosingMovement ? 'Choose a Number' : 'Choose Dice';
    const choices = choosingMovement
        ? moveDiceImages.slice(1).map((image, index) => [index + 1, String(index + 1)])
        : Object.entries(diceChoices);

    diceOptions.classList.toggle('is-custom-dice', choosingMovement);
    diceOptions.replaceChildren();
    for (const [type, label] of choices) {
        const option = document.createElement('button');
        option.type = 'button';
        option.disabled = movementPending && (choosingMovement || movementDiceTypes.has(type));

        const image = document.createElement('img');
        image.src = choosingMovement ? moveDiceImages[type] : defaultImages[type];
        image.alt = '';
        option.append(image);
        if (choosingMovement) {
            option.setAttribute('aria-label', label);
        } else {
            option.append(label);
        }

        option.addEventListener('click', () => {
            if (choosingMovement) {
                if (!movementPending && currentTurn < MAX_TURNS && slot.dataset.item === 'Custom Mushroom') {
                    useCustomMovement(slot, type, image);
                }
                return;
            }
            if (movementPending && movementDiceTypes.has(type)) return;
            setRollType(type);
            dicePicker.close();
        });
        diceOptions.append(option);
    }
    dicePicker.showModal();
}

document.getElementById('open-dice-picker').addEventListener('click', () => {
    if (!rewardRollPending) openDicePicker();
});

async function useCustomMovement(slot, value, selectedImage) {
    movementPending = true;
    const start = selectedImage.getBoundingClientRect();
    const image = moveDiceImages[value];
    const die = document.getElementById('die-0');
    const flyingDie = selectedImage.cloneNode();

    dicePicker.close();
    setRollType('move');
    die.src = image;
    die.style.visibility = 'hidden';

    try {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await die.decode();
            const end = die.getBoundingClientRect();
            Object.assign(flyingDie.style, {
                position: 'fixed',
                left: `${end.left}px`,
                top: `${end.top}px`,
                width: `${end.width}px`,
                height: `${end.height}px`,
                pointerEvents: 'none',
                zIndex: '10000'
            });
            document.body.append(flyingDie);
            const x = start.left + start.width / 2 - end.left - end.width / 2;
            const y = start.top + start.height / 2 - end.top - end.height / 2;
            const startScale = start.width / end.width;
            await flyingDie.animate([
                { transform: `translate(${x}px, ${y}px) scale(${startScale})` },
                { transform: `scale(${startScale * .35})` }
            ], { duration: 460, easing: 'ease-in-out', fill: 'forwards' }).finished;
        }
    } catch (error) {
        console.error('Custom movement animation failed:', error);
    } finally {
        flyingDie.remove();
        die.style.visibility = 'visible';
        setSlotItem(slot, 'Item');
        console.log(`Custom Mushroom roll: ${value}`);
        await finishMovementRoll(value, image);
    }
}

function setRollType(value) {
    const wasBattleDice = rollType === 'battle';
    const wasBowserDice = rollType === 'bowser' || rollType === 'bowserFury';
    const shopMusicDice = ['lucky', 'toadShop', 'bowserShop'];
    const wasShopMusicDice = shopMusicDice.includes(rollType);
    const isShopMusicDice = shopMusicDice.includes(value);
    const isBowserDice = value === 'bowser' || value === 'bowserFury';
    rollType = value;
    renderMovementBonus();
    setDefaultImage();
    if (value === 'battle' && !wasBattleDice) battleMusic.start();
    if (value !== 'battle' && wasBattleDice) battleMusic.fadeOut();
    if (isBowserDice && !wasBowserDice) bowserDiceMusic.start();
    if (wasBowserDice && !isBowserDice) bowserDiceMusic.fadeOut();
    if (isShopMusicDice && !wasShopMusicDice) shopDiceMusic.start();
    if (wasShopMusicDice && !isShopMusicDice) shopDiceMusic.fadeOut();
}

// Initially set the default image
setDefaultImage();

function rollDice() {
    setTimeout(function () {
        if (rewardRollPending || abilityReveal.open || diceEvent.open) return;
        if (movementPending && (!awaitingLanding || movementDiceTypes.has(rollType))) return;

        if (rollType === 'move') {
            rollMoveDice();
        } else if (rollType === 'character') {
            rollCharacter();
        } else if (rollType === 'lucky') {
            rollLuckySpace();
        } else if (rollType === 'cursed') {
            rollCursedDice();
        } else if (rollType === 'bowser') {
            rollBowserDice();
        } else if (rollType === 'bowserFury') {
            rollBowserFuryDice();
        } else if (rollType === 'toadShop') {
            rollToadShopDice();
        } else if (rollType === 'bowserShop') {
            rollBowserShopDice();
        } else if (rollType === 'block') {
            rollBlockDice();
        } else if (rollType === 'mini') {
            rollMiniDice();
        } else if (rollType === 'chance') {
            rollChanceDice();
        } else if (rollType === 'battle') {
            rollBattleDice();
        }
    });
}

// Position the current die’s outcome thumbnails around the available part of the circle.
function displayDiceThumbnailImages(imageObject) {
    // Select the new container
    const diceThumbnailContainer = document.getElementById('diceThumbnailContainer');

    // Clear the existing content in the container
    diceThumbnailContainer.innerHTML = '';

    // Get the container dimensions for circular positioning
    const containerWidth = diceThumbnailContainer.offsetWidth;
    const containerHeight = diceThumbnailContainer.offsetHeight;
    const centerX = containerWidth / 2;
    const centerY = containerHeight / 2;
    const radius = Math.min(centerX, centerY) * 0.82; // 82% of the smallest dimension
    const totalImages = Object.keys(imageObject).length;

    // Adjust starting angle to center the first image at 12 o'clock
    if (!totalImages) return;
    const hasMushroom = pendingMushrooms.red > 0 || pendingMushrooms.gold > 0;
    const useLowerArc = awaitingLanding && hasMushroom;
    const lowerArcStart = -Math.PI / 15;
    const lowerArcEnd = Math.PI - lowerArcStart;
    const angleStep = useLowerArc
        ? (lowerArcEnd - lowerArcStart) / Math.max(1, totalImages - 1)
        : 2 * Math.PI / totalImages;
    let baseAngle = totalImages % 2 === 0 ? -angleStep / 2 : -Math.PI / 2;

    if (useLowerArc) {
        baseAngle = totalImages === 1 ? Math.PI / 2 : lowerArcStart;
    } else if (awaitingLanding || hasMushroom) {
        // Center the occupied corner in the nearest gap in the full ring.
        const indicatorAngle = awaitingLanding ? -3 * Math.PI / 4 : -Math.PI / 4;
        const stepsToIndicator = (indicatorAngle - baseAngle) / angleStep;
        baseAngle += (stepsToIndicator - Math.floor(stepsToIndicator) - .5) * angleStep;
    }

    let index = 0;
    for (const key in imageObject) {
        if (imageObject.hasOwnProperty(key)) {
            const imageUrl = imageObject[key];

            // Calculate position for each image
            const angle = baseAngle + index * angleStep;
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);

            // Create and position the image
            const img = document.createElement('img');
            img.src = imageUrl;
            img.style.position = 'absolute';
            img.style.left = `${x}px`;
            img.style.top = `${y}px`;
            img.style.transform = 'translate(-50%, -50%)'; // Center the image
            img.style.width = '10%'; // Adjust this as needed
            img.style.height = 'auto';

            // Append the image to the container
            diceThumbnailContainer.appendChild(img);
            index++;
        }
    }
}

//If you want the moveDiceImages to be displayed whenever the moveDice is selected (Or by default when the page loads, use the code below. Be sure to update the getCurrentDiceImages function as well...specifically, the return value of the move rolltype should be set to moveDiceImages instead of '')
// Initialize the rollType to 'move' when the page loads
//let rollType = 'move';  // Default to moveDiceImages

// Call the function to display images for the default rollType
//window.addEventListener('load', () => {
    //const defaultImages = getCurrentDiceImages();  // Get images based on rollType
    //displayDiceThumbnailImages(defaultImages);  // Display those images
//});

// Recalculate positions on window resize
window.addEventListener("resize", () => {
    const currentImages = getCurrentDiceImages(); // Reuse your existing logic
    displayDiceThumbnailImages(currentImages);
});

function displayImageInContainer(imageUrl, container) {
    // Create an image element
    const imageElement = document.createElement('img');
    // Set the source of the image
    imageElement.setAttribute('src', imageUrl);
    // Append the image element to the specified container
    container.appendChild(imageElement);
}

function getCurrentDiceImages() {
    // Return the corresponding image object based on the current roll type
    //if (rollType === 'move') {
        //return moveDiceImages;
    if (rollType === 'move') {
    return '';
    } else if (rollType === 'character') {
        return characterDiceImages;
    } else if (rollType === 'lucky') {
        return diceLuckySpaceImages;
    } else if (rollType === 'cursed') {
        return cursedDiceImages;
    } else if (rollType === 'bowser') {
        return bowserDiceImages;
    } else if (rollType === 'bowserFury') {
        return bowserFuryDiceImages;
    } else if (rollType === 'toadShop') {
        return diceToadShopImages;
    } else if (rollType === 'bowserShop') {
        return diceBowserShopImages;
    } else if (rollType === 'block') {
        return blockDiceImages;
    } else if (rollType === 'mini') {
        return miniDiceImages;
    } else if (rollType === 'chance') {
        return chanceDiceImages;
    } else if (rollType === 'battle') {
        return battleDiceImages;
    }
}

function displayImageOnScreen(imageUrl) {
    // Create an image element
    const imageElement = document.createElement('img');

    // Set the source of the image
    imageElement.setAttribute('src', imageUrl);

    // Append the image element to the body (or another container element)
    document.body.appendChild(imageElement);
}

// Add a click event listener to the dice image
document.getElementById('die-0').addEventListener('click', function(event) {
    event.stopPropagation();
    rollDice();
});

//This informs the user that the "Changes you made may not be saved" if you reload the page. It is a fail safe option in case someone accidentally refreshes their screen. If a refresh is successful, then the data on the page is lost.
window.addEventListener('beforeunload', function (e) {
    // Cancel the event
    e.preventDefault(); // If you prevent default behavior in Mozilla Firefox prompt will always be shown
    // Chrome requires returnValue to be set
    e.returnValue = '';
});

document.addEventListener("DOMContentLoaded", function() {
// Get the character parameter (e.g. ?character=mario) from the URL
const urlParams = new URLSearchParams(window.location.search);
const character = urlParams.get('character');

// This defines the CSS files and character name to be displayed when a character is chosen on the character selection page. For instance, if Mario is the chosen character, then the page that is displayed on click has a red background and says "Mario" at the top of the page.
const characterData = {
    'mario': {
        cssFile: 'mario.css',
        // name: 'Mario',
        image: 'images/mario_main_img.png'
    },
    'boo': {
        cssFile: 'boo.css',
        // name: 'Boo',
        image: 'images/boo_main_img.png'
    },
    'bobomb': {
        cssFile: 'bobomb.css',
        // name: 'Bob-omb',
        image: 'images/bobomb_main_img.png'
    },
    'drybones': {
        cssFile: 'drybones.css',
        // name: 'Dry Bones',
        image: 'images/drybones_main_img.png'
    },
    'yoshi': {
        cssFile: 'yoshi.css',
        // name: 'Yoshi',
        image: 'images/yoshi_main_img.png'
    },
    'peach': {
        cssFile: 'peach.css',
        // name: 'Peach',
        image: 'images/peach_main_img.png'
    },
    'rosalina': {
        cssFile: 'rosalina.css',
        // name: 'Rosalina',
        image: 'images/rosalina_main_img.png'
    },
    'koopa': {
        cssFile: 'koopa.css',
        // name: 'Koopa',
        image: 'images/koopa_main_img.png'
    },
    'cattoad': {
        cssFile: 'cattoad.css',
        // name: 'Cat Toad',
        image: 'images/cat_toad_main_img.png'
    },
    'toad': {
        cssFile: 'toad.css',
        // name: 'Toad',
        image: 'images/toad_main_img.png'
    },
    'dk': {
        cssFile: 'dk.css',
        // name: 'DK',
        image: 'images/dk_main_img.png'
    },
    'bowser': {
        cssFile: 'bowser.css',
        // name: 'Bowser',
        image: 'images/bowser_main_img.png'
    },
    'daisy': {
        cssFile: 'daisy.css',
        image: 'images/daisy_main_img.png'
    },
    // Add more characters and CSS files as needed
};

// Dynamically load the CSS file for the selected character
if (characterData[character]) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = characterData[character].cssFile;
    document.head.appendChild(link);

    // Update the character name in the <h1> element
    // document.getElementById('character-name').textContent = characterData[character].name;

    // Update the character and item images
    document.getElementById('character-image').src = characterData[character].image;
}

const itemDescriptions = {
    'Red Mushroom': 'Adds 5 to your next Move, Cursed, or Mini Dice roll.',
    'Gold Mushroom': 'Adds 10 to your next Move, Cursed, or Mini Dice roll.',
    'Mini Mushroom': 'Make any player, including yourself, small for 1 turn. Small players may only move up to 6 spaces, but they can squeeze through gates with no key. If another player lands on or moves past a mini player, they are squished, and lose 5 coins.',
    'Custom Mushroom': 'Choose a number 1-10. Move that many spaces.',
    'Poison Mushroom': 'Choose who to poison. Poisoned players can only move 1 to 3 spaces this turn.',
    'Reverse Mushroom': 'Move backwards for this turn',
    'Genie Lamp': 'Takes you directly to the star.',
    'Blue Lamp': 'Moves the star(s) to a new location.',
    'Key': 'Opens a locked gate.',
    'Boo Bell': 'Calls Boo to you. Acts the same as if you landed on the Boo Space.',
    'Boo Spray': 'Prevents someone from using Boo against you.',
    'Dueling Glove': 'Triggers a duel mini game. You choose your opponent and the wager. Min/Max = 5 Coins/All the coins you have',
    'Plunder Chest': 'Take one item from another player.',
    'Warp Block': 'Roll a character dice. Switch spots with that character.',
    'Koopa Card': 'Gain all coins in the bank when you pass the bank space.',
    'Item Bag': 'Tap the bag three times to draw three random items.',
    'Lucky Charm': 'Make any player, including yourself, compete against Game Guy.'
    // Add descriptions for other items
};

const itemPicker = document.getElementById('item-picker');
const itemDetails = document.getElementById('item-details');
const shopItemPreview = document.getElementById('shop-item-preview');
const shopItemBuy = document.getElementById('buy-shop-item');
const itemOptions = document.getElementById('item-options');
const itemShopChoices = document.getElementById('item-shop-choices');
const itemShopBack = document.getElementById('item-shop-back');
const freeItemPickerButton = document.getElementById('open-free-item-picker');
const freeItemLabels = {
    'Poison Mushroom': 'Cursed Mushroom',
    'Koopa Card': 'Koopa Bank Card',
    'Lucky Charm': 'Game Guy Coin'
};
const itemShopGroups = {
    toad: {
        title: 'Toad Shop',
        items: ['Red Mushroom', 'Gold Mushroom', 'Custom Mushroom', 'Genie Lamp', 'Key', 'Warp Block', 'Reverse Mushroom']
    },
    bowser: {
        title: 'Bowser Shop',
        // The inventory key for Cursed Mushroom is Poison Mushroom.
        items: ['Poison Mushroom', 'Mini Mushroom', 'Blue Lamp',
            'Boo Bell', 'Boo Spray', 'Dueling Glove', 'Plunder Chest']
    }
};
const itemButtons = new Map();
// The inventory slot that opened the item menu and receives an item bought there.
let activeItemSlot;
// Distinguishes regular shopping, Online Shopper, the free picker, and Plunder Chest.
let itemPickerMode;
const itemPrices = {
    'Red Mushroom': 5,
    'Key': 5,
    'Warp Block': 5,
    'Poison Mushroom': 5,
    'Reverse Mushroom': 5,
    'Gold Mushroom': 10,
    'Mini Mushroom': 10,
    'Custom Mushroom': 10,
    'Dueling Glove': 10,
    'Boo Spray': 10,
    'Plunder Chest': 10,
    'Blue Lamp': 10,
    'Boo Bell': 15,
    'Genie Lamp': 20,
    // Reserved for rewards and Plunder Chest.
    // 'Koopa Card': 30,
    // 'Item Bag': 30,
    // 'Lucky Charm': 30
};

// Resolve mode-specific pricing before applying the regular shop’s rounded coupon discount.
function pickerItemPrice(item) {
    if (itemPickerMode === 'plunder' || itemPickerMode === 'free') return 0;
    const price = itemPrices[item] ?? 0;
    if (itemPickerMode === 'online') return price + 5;
    if (selectedAbility === 'coupon-clipper') {
        const halfPrice = Math.round(price / 2 / COIN_WHEEL_STEP) * COIN_WHEEL_STEP;
        return Math.max(COIN_WHEEL_STEP, halfPrice);
    }
    return price;
}

function renderItemPicker(shop) {
    const plunder = itemPickerMode === 'plunder';
    const free = itemPickerMode === 'free';
    const browsing = !plunder && !free && !shop;
    const balance = Number(document.getElementById('coin_drop_down').value);
    document.getElementById('item-picker-title').textContent = shop?.title ?? {
        plunder: 'Which item did you take?',
        shop: 'Select an Item',
        free: 'Select a Free Item',
        online: 'Online Shopper'
    }[itemPickerMode];
    itemPicker.classList.toggle('is-item-shop', !plunder);
    itemPicker.classList.toggle('is-free-item-picker', free);
    itemShopChoices.hidden = !browsing;
    itemOptions.hidden = browsing;
    itemShopBack.hidden = !shop && !free;
    freeItemPickerButton.hidden = !browsing || itemPickerMode !== 'shop';
    itemOptions.replaceChildren();
    const items = plunder || free ? itemButtons.keys() : shop?.items ?? [];
    for (const item of items) {
        const option = itemButtons.get(item);
        itemOptions.append(option);
        const cost = pickerItemPrice(item);
        const price = option.querySelector('.item-picker-price');
        price.hidden = plunder;
        const label = free ? freeItemLabels[item] ?? item
            : !plunder && item === 'Poison Mushroom' ? 'Cursed Mushroom' : item;
        price.textContent = free ? label : cost ? `${cost} coins` : 'Free';
        option.classList.toggle('is-unaffordable', balance < cost);
        option.setAttribute('aria-label', plunder || free ? label : `${label}, ${price.textContent}`);
    }
}

function openItemPicker(mode = 'shop') {
    itemPickerMode = mode;
    renderItemPicker();
    itemPicker.showModal();
    if (mode !== 'plunder') itemShopChoices.querySelector('button').focus();
}

for (const button of itemShopChoices.querySelectorAll('button')) {
    button.addEventListener('click', () => {
        renderItemPicker(itemShopGroups[button.dataset.shop]);
        itemShopBack.focus();
    });
}

itemShopBack.addEventListener('click', () => {
    if (itemPickerMode === 'free') {
        itemPickerMode = 'shop';
        renderItemPicker();
        freeItemPickerButton.focus();
        return;
    }
    renderItemPicker();
    itemShopChoices.querySelector('button').focus();
});

freeItemPickerButton.addEventListener('click', () => {
    if (!itemPicker.open || itemPickerMode !== 'shop' || freeItemPickerButton.hidden) return;
    itemPickerMode = 'free';
    renderItemPicker();
    itemOptions.querySelector('button').focus();
});

document.getElementById('use-online-shopper').addEventListener('click', () => {
    if (selectedAbility !== 'online-shopper' || rewardRollPending) return;
    abilityDetails.close();
    openItemPicker('online');
});

itemSlots.forEach(slot => {
    slot.addEventListener('click', () => {
        activeItemSlot = slot;
        const item = slot.dataset.item;
        if (item === 'Item') {
            openItemPicker();
            return;
        }

        document.getElementById('item-name').textContent = item;
        document.getElementById('item-description').textContent = itemDescriptions[item];
        itemDetails.showModal();
    });
});

// Show the item details and return whether the player confirmed the purchase.
function previewShopItem(item, price, canAfford) {
    document.getElementById('shop-item-name').textContent = freeItemLabels[item] ?? item;
    document.getElementById('shop-item-image').src = itemImages[item];
    document.getElementById('shop-item-description').textContent = itemDescriptions[item];
    document.getElementById('shop-item-cost').textContent = canAfford
        ? `Cost: ${price} coins`
        : `Cost: ${price} coins. You don't have enough coins.`;
    shopItemBuy.disabled = !canAfford;
    shopItemPreview.returnValue = '';
    return new Promise(resolve => {
        shopItemPreview.addEventListener('close', () => resolve(shopItemPreview.returnValue === 'buy'), { once: true });
        shopItemPreview.showModal();
    });
}

for (const item of Object.keys(itemImages)) {
    if (item === 'Item') continue;

    const option = document.createElement('button');
    option.type = 'button';

    const image = document.createElement('img');
    image.src = itemImages[item];
    image.alt = '';
    option.dataset.item = item;
    const priceLabel = document.createElement('span');
    priceLabel.className = 'item-picker-price';
    option.append(image, priceLabel);

    option.addEventListener('click', async () => {
        if (!itemPicker.open || option.parentElement !== itemOptions || shopItemPreview.open || rewardRollPending) return;
        const price = pickerItemPrice(item);
        const counter = document.getElementById('coin_drop_down');
        if (itemPickerMode === 'plunder') {
            setSlotItem(activeItemSlot, 'Item');
            saveState();
            itemPicker.close();
            await revealItemReward(item, { image: itemImages[item], name: item });
            return;
        }

        const slot = itemPickerMode === 'shop' || itemPickerMode === 'free' ? activeItemSlot : null;
        const name = itemPickerMode === 'free' ? freeItemLabels[item] ?? item : item;
        if (price > 0 && !(await previewShopItem(item, price, Number(counter.value) >= price))) return;
        if (!itemPicker.open || Number(counter.value) < price || rewardRollPending) return;
        itemPicker.close();
        rewardRollPending = true;
        try {
            await revealItemReward(item, { image: itemImages[item], name }, price, slot);
        } finally {
            rewardRollPending = false;
        }
    });

    itemButtons.set(item, option);
}

const bagDialog = document.getElementById('item-bag-dialog');
const bagDraw = bagDialog?.querySelector('#draw-bag-item');
const bagImage = bagDraw?.querySelector('img');
const bagCount = bagDialog?.querySelector('#item-bag-count');
const bagRewards = [...new Set([
    ...toadShopDice,
    ...bowserShopDice.map(item => item === 'Cursed Mushroom' ? 'Poison Mushroom' : item),
    ...blockDice.map(outcome => outcome.side)
])].filter(item => Object.hasOwn(itemImages, item));
let bagDrawsLeft = 0;
let bagSourceSlot;

bagDialog?.addEventListener('cancel', event => event.preventDefault());

function openItemBag(slot) {
    if (!bagDialog || bagDialog.open || rewardRollPending || abilityReveal.open) return;
    bagSourceSlot = slot;
    bagDrawsLeft = 3;
    bagCount.textContent = 'Tap the bag for an item. 3 draws left.';
    bagDraw.disabled = false;

    setSlotItem(slot, 'Item');
    saveState();
    itemDetails.close();
    bagDialog.showModal();
    bagDraw.focus();
}

bagDraw?.addEventListener('click', async () => {
    if (!bagDialog.open || bagDraw.disabled || bagDrawsLeft === 0) return;
    bagDraw.disabled = true;

    try {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await bagImage.animate([
                { transform: 'scale(1)' },
                { transform: 'scale(1.1, .75)', offset: .55 },
                { transform: 'scale(1)' }
            ], { duration: 240, easing: 'ease-out' }).finished;
        }

        const rect = bagImage.getBoundingClientRect();
        const item = bagRewards[Math.floor(Math.random() * bagRewards.length)];
        await revealItemReward(item, {
            image: itemImages[item],
            name: item,
            origin: { x: rect.left + rect.width / 2, y: rect.top + rect.height * .1, width: rect.width * .38 },
            revealDuration: 1800,
            fromItemBag: true
        });

        bagDrawsLeft--;
        if (bagDrawsLeft === 0) {
            bagDialog.close();
            bagSourceSlot.focus();
        } else {
            bagCount.textContent = `Tap the bag for an item. ${bagDrawsLeft} ${bagDrawsLeft === 1 ? 'draw' : 'draws'} left.`;
        }
    } finally {
        if (bagDialog.open) {
            bagDraw.disabled = false;
            bagDraw.focus();
        }
    }
});

function confirmGenieTravel() {
    const dialog = document.getElementById('genie-lamp-confirm');
    if (!dialog || dialog.open) return Promise.resolve(false);
    dialog.returnValue = '';
    return new Promise(resolve => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'travel'), { once: true });
        dialog.showModal();
    });
}

async function playGenieLamp(dialog, canBuyStar) {
    const lamp = document.getElementById('genie-lamp-image');
    const tapLamp = document.getElementById('tap-genie-lamp');
    const smoke = document.getElementById('genie-smoke');
    const track = document.getElementById('genie-space-track');
    const flight = document.getElementById('genie-flight');
    const landed = document.getElementById('genie-landed-character');
    const result = document.getElementById('genie-lamp-result');
    const done = document.getElementById('done-genie-lamp');
    const portrait = document.getElementById('character-image').getAttribute('src') || 'images/mario_main_img.png';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const keepOpen = event => event.preventDefault();

    flight.src = landed.src = portrait;
    track.hidden = true;
    smoke.hidden = true;
    flight.hidden = true;
    landed.style.visibility = 'hidden';
    done.hidden = true;
    result.textContent = 'Tap the lamp to travel to the Star Space.';
    if (tapLamp) tapLamp.disabled = false;
    dialog.addEventListener('cancel', keepOpen);
    dialog.showModal();

    try {
        if (tapLamp) {
            tapLamp.focus();
            await new Promise(resolve => tapLamp.addEventListener('click', resolve, { once: true }));
            tapLamp.disabled = true;
        }
        result.textContent = '';
        if (!reduceMotion) {
            await squeezeAndSmoke(lamp, smoke);
        }

        track.hidden = false;
        if (!reduceMotion) {
            track.animate([{ opacity: 0 }, { opacity: 1 }], 320);

            const plume = smoke.getBoundingClientRect();
            const target = landed.getBoundingClientRect();
            await animateBoardArc(flight, {
                left: plume.left + plume.width / 2 - target.width / 2,
                top: plume.top + plume.height / 2 - target.width / 2,
                width: target.width,
                height: target.width
            }, target, 1);
        }

        flight.hidden = true;
        landed.style.visibility = '';
        track.querySelector('.genie-star-space').animate(
            [{ filter: 'drop-shadow(0 0 10px #e3a800)' }, { filter: 'none' }],
            { duration: reduceMotion ? 0 : 550 }
        );
        result.textContent = canBuyStar
            ? 'Move your piece to the current Star Space.'
            : 'Move your piece to the current Star Space. A star costs 20 coins.';
        done.textContent = 'Done';
        done.hidden = false;
        done.focus();
        await new Promise(resolve => done.addEventListener('click', resolve, { once: true }));
        genieLampMusic.fadeOut();

        if (canBuyStar) {
            dialog.close();
            await buyStar(document.getElementById('coin_drop_down'));
        }
    } finally {
        for (const element of [smoke, flight]) {
            element.hidden = true;
            element.getAnimations().forEach(animation => animation.cancel());
        }
        dialog.removeEventListener('cancel', keepOpen);
        dialog.close();
    }
}

function characterChoice(player, onClick, listen) {
    const choice = document.createElement('button');
    const image = document.createElement('img');
    choice.type = 'button';
    image.src = player.image;
    image.alt = '';
    choice.append(image, player.name);
    choice.addEventListener('click', onClick, listen);
    return choice;
}

function renderCharacterOptions(options, onSelect, listen, includeSelf = false) {
    const roster = activePlayers.length >= 2
        ? [...new Set([...activePlayers, 'bowser'])]
        : Object.keys(chancePlayers);
    const ownCharacter = Object.hasOwn(chancePlayers, character) ? character : 'mario';
    const candidates = includeSelf
        ? [...new Set([ownCharacter, ...roster])]
        : roster.filter(id => id !== ownCharacter);
    options.replaceChildren(...candidates.map(id => characterChoice(
        chancePlayers[id], () => onSelect(chancePlayers[id], id), listen
    )));
}

function openDuelingGlove(dialog, slot) {
    const message = document.getElementById('duel-message');
    const opponents = document.getElementById('duel-opponents');
    const form = document.getElementById('duel-wager-form');
    const wheel = document.getElementById('duel-coin-wheel');
    const limit = document.getElementById('duel-wager-limit');
    const confirmWager = document.getElementById('confirm-duel-wager');
    const winners = document.getElementById('duel-winners');
    const cancel = document.getElementById('cancel-duel');
    const coinCounter = document.getElementById('coin_drop_down');
    const currentPlayer = chancePlayers[character] ?? chancePlayers.mario;
    const handlers = new AbortController();
    const listen = { signal: handlers.signal };
    let opponent;
    let wagerAmount;
    let wagerLocked = false;
    let resolved = false;

    message.textContent = 'Choose a character to duel.';
    opponents.hidden = false;
    form.hidden = true;

    winners.hidden = true;
    winners.replaceChildren();
    cancel.hidden = false;

    renderCharacterOptions(opponents, player => {
        opponent = player;
        const max = Math.floor(Number(coinCounter.value) / COIN_WHEEL_STEP) * COIN_WHEEL_STEP;
        opponents.hidden = true;
        form.hidden = false;
        message.textContent = `Duel ${player.name}. Wager only what both players can handle.`;
        wheel.hidden = false;
        confirmWager.disabled = false;
        limit.textContent = '';
        wagerAmount = setupCoinWheel(wheel, 0, max, handlers.signal).read;
        wheel.focus();
    }, listen);

    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!opponent || !wagerAmount || wagerLocked) return;
        const amount = wagerAmount();
        if (amount > Number(coinCounter.value)) return;

        wagerLocked = true;
        form.hidden = true;
        cancel.hidden = true;
        winners.hidden = false;
        message.textContent = `${amount} coins are on the line. Who won the duel?`;

        async function pickWinner(won) {
            if (resolved) return;
            resolved = true;
            setSlotItem(slot, 'Item');
            saveState();
            dialog.close();
            if (amount > 0) await revealLandingCoins(coinCounter, won ? amount : -amount);
        }

        winners.append(
            characterChoice(currentPlayer, () => pickWinner(true), listen),
            characterChoice(opponent, () => pickWinner(false), listen)
        );
        winners.firstElementChild?.focus();
    }, listen);

    dialog.addEventListener('cancel', event => {
        if (wagerLocked) event.preventDefault();
    }, listen);
    dialog.addEventListener('close', () => {
        handlers.abort();
        slot.focus();
    }, { once: true });

    dialog.showModal();
    opponents.firstElementChild?.focus();
}

const booBellClip = preloadGameAudio(new Audio('audio/boo_bell.mp3'));

function ringBooBell(image, reduceMotion) {
    if (!document.getElementById('diceAudio').muted) {
        booBellClip.currentTime = 0;
        booBellClip.play().catch(() => {});
    }

    if (reduceMotion) return Promise.resolve();

    return image.animate([
        [0, 0], [.23, -22], [.55, 12], [1, 0]
    ].map(([offset, angle]) => ({
        offset,
        transform: `rotate(${angle}deg)`,
        transformOrigin: '50% 22%',
        easing: 'ease-in-out'
    })), { duration: 700 }).finished;
}

function openBooBell(dialog, slot) {
    const launch = document.getElementById('boo-bell-launch');
    const bellImage = launch.querySelector('img');
    const options = document.getElementById('boo-bell-options');
    const portrait = document.getElementById('boo-bell-portrait');
    const recipient = document.getElementById('boo-bell-recipient');
    const landedBoo = document.getElementById('boo-bell-landed');
    const track = document.getElementById('boo-bell-track');
    const flight = document.getElementById('boo-bell-flight');
    flight.src = landedBoo.src = BOO_BELL_GHOST_IMAGE;
    const message = document.getElementById('boo-bell-message');
    const send = document.getElementById('send-boo-bell');
    const close = document.getElementById('close-boo-bell');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const handlers = new AbortController();
    const listen = { signal: handlers.signal };
    let target;
    let sending = false;
    let laughTimer;
    let ghost;

    bellImage.src = 'images/items/boo_bell_blank.png';
    message.textContent = 'Tap the bell to send Boo to another player.';
    launch.hidden = false;
    launch.disabled = false;
    launch.style.visibility = '';
    options.replaceChildren();
    options.hidden = true;
    portrait.hidden = true;
    track.hidden = true;
    flight.hidden = true;
    send.hidden = true;
    close.hidden = false;
    close.textContent = 'Cancel';

    renderCharacterOptions(options, (player, id) => {
        target = { ...player, mainImage: characterData[id].image };
        options.hidden = true;
        portrait.src = player.image;
        portrait.hidden = false;
        message.textContent = `Send Boo to ${player.name}?`;
        if (!reduceMotion) portrait.animate([
            { transform: 'scale(.55)' },
            { transform: 'scale(1)' }
        ], { duration: 240, easing: 'ease-out' });
        send.hidden = false;
        send.focus();
    }, listen);

    launch.addEventListener('click', async () => {
        if (launch.disabled) return;
        launch.disabled = true;
        await ringBooBell(bellImage, reduceMotion);
        if (handlers.signal.aborted) return;
        await actionDelay(1500);
        if (handlers.signal.aborted) return;

        message.textContent = 'Boo appears!';
        playBooLaugh();
        laughTimer = setTimeout(() => {
            booBellLaugh.pause();
            laughTimer = null;
        }, 2000);

        const bounds = bellImage.getBoundingClientRect();
        ghost = createBooGhost(
            dialog,
            `min(${bounds.width * 4}px, calc(100vw - 16px))`,
            `min(${bounds.height * 4}px, calc(100dvh - 16px))`
        );

        let bellFade;
        if (reduceMotion) {
            bellImage.style.visibility = 'hidden';
        } else {
            bellFade = bellImage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 2000, fill: 'forwards' });
            await fadeBooGhost(ghost, 0, 1);
        }
        if (!handlers.signal.aborted) await actionDelay(1000);
        bellFade?.cancel();
        if (handlers.signal.aborted) return;

        launch.hidden = true;
        bellImage.style.visibility = '';
        bellImage.src = BOO_BELL_GHOST_IMAGE;
        if (reduceMotion) {
            ghost.remove();
            ghost = null;
        }
        message.textContent = 'Choose a character to send Boo to!';
        options.hidden = false;
        if (ghost) {
            options.inert = true;
            await Promise.all([
                fadeBooGhost(ghost, 1, 0),
                options.animate([{ opacity: 0 }, { opacity: 1 }], 2000).finished
            ]);
            ghost.remove();
            ghost = null;
            if (handlers.signal.aborted) return;
            options.inert = false;
        }
        options.firstElementChild?.focus();
    }, listen);

    send.addEventListener('click', async () => {
        if (sending || send.hidden || !target) return;
        sending = true;
        send.hidden = true;
        close.hidden = true;
        portrait.hidden = true;
        setSlotItem(slot, 'Item');
        saveState();

        recipient.src = target.mainImage;
        landedBoo.style.visibility = 'hidden';
        launch.hidden = false;
        track.hidden = false;
        message.textContent = `Sending Boo to ${target.name}...`;
        try {
            playBooLaugh();
            if (!reduceMotion) {
                const start = bellImage.getBoundingClientRect();
                const landing = landedBoo.getBoundingClientRect();
                launch.style.visibility = 'hidden';
                track.animate([{ opacity: 0 }, { opacity: 1 }], 320);
                await animateBoardArc(flight, start, landing, landing.width / start.width);
            }
        } finally {
            flight.hidden = true;
            flight.getAnimations().forEach(animation => animation.cancel());
            launch.hidden = true;
            landedBoo.style.visibility = '';
            message.replaceChildren(
                `Have ${target.name} open `, actionLabel('Actions'),
                ', tap ', actionLabel('Boo'),
                ', then choose ', actionLabel('Block!'), ' on their device.'
            );
            sending = false;
            close.textContent = 'Done';
            close.hidden = false;
            close.focus();
        }
    }, listen);

    dialog.addEventListener('cancel', event => {
        if (sending) event.preventDefault();
    }, listen);
    dialog.addEventListener('close', () => {
        handlers.abort();
        if (laughTimer != null) {
            clearTimeout(laughTimer);
            booBellLaugh.pause();
        }
        ghost?.remove();
        bellImage.style.visibility = '';
        options.inert = false;
        slot.focus();
    }, { once: true });

    dialog.showModal();
    launch.focus();
}

async function playBooSpray(dialog) {
    const bottle = document.getElementById('boo-spray-bottle');
    const sprayButton = document.getElementById('use-boo-spray');
    const target = document.getElementById('boo-spray-target');
    const mist = document.getElementById('boo-spray-mist');
    const result = document.getElementById('boo-spray-result');
    const done = document.getElementById('done-boo-spray');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const keepOpen = event => event.preventDefault();
    let spray;
    let spin;

    mist.hidden = true;
    done.hidden = true;
    result.textContent = 'Tap the Boo Spray to scare away Boo!';
    sprayButton.disabled = false;
    dialog.addEventListener('cancel', keepOpen);
    dialog.showModal();

    try {
        await new Promise(resolve => {
            sprayButton.addEventListener('click', () => {
                if (!diceSound.muted) {
                    booSprayAudio.currentTime = 0;
                    booSprayAudio.play().catch(() => {});
                }
                resolve();
            }, { once: true });
        });
        sprayButton.disabled = true;
        result.textContent = '';
        if (!reduceMotion) {
            const bottleRect = bottle.getBoundingClientRect();
            const booRect = target.getBoundingClientRect();
            const nozzleX = bottleRect.left + bottleRect.width * .67;
            mist.style.left = `${nozzleX}px`;
            mist.style.top = `${bottleRect.top + bottleRect.height * .26}px`;
            mist.style.width = `${booRect.left + booRect.width * .62 - nozzleX}px`;
            mist.hidden = false;

            bottle.animate([
                { transform: 'scale(1)' },
                { transform: 'scale(1.1, .74)', offset: .42 },
                { transform: 'scale(1)' }
            ], { duration: 340, easing: 'ease-out' });
            spray = mist.animate([
                { transform: 'translateY(-50%) scale(.03, .35)', opacity: 0 },
                { transform: 'translateY(-50%) scale(1, 1)', opacity: .95, offset: .43 },
                { transform: 'translateY(-50%) scale(1.13, 1.3)', opacity: 0 }
            ], { delay: 75, duration: 680, easing: 'ease-out', fill: 'both' });
            await actionDelay(365);
        }

        playBooLaugh();
        const exitDistance = window.innerWidth - target.getBoundingClientRect().left;
        spin = target.animate(reduceMotion ? [{ opacity: 1 }, { opacity: 0 }] : [
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
            { transform: `translate(${exitDistance * .34}px, -32px) rotate(260deg)`, opacity: 1, offset: .43 },
            { transform: `translate(${exitDistance + target.offsetWidth}px, -70px) rotate(810deg) scale(.65)`, opacity: 0 }
        ], { duration: reduceMotion ? 150 : 720, easing: 'ease-in', fill: 'forwards' });
        await spin.finished;
        result.textContent = 'Boo was scared away!';
        done.hidden = false;
        done.focus();
        await new Promise(resolve => done.addEventListener('click', resolve, { once: true }));
    } finally {
        mist.hidden = true;
        spray?.cancel();
        spin?.cancel();
        dialog.removeEventListener('cancel', keepOpen);
        dialog.close();
    }
}

function openGameGuyTarget(dialog, slot) {
    const options = document.getElementById('game-guy-targets');
    const message = document.getElementById('game-guy-target-message');
    const confirm = document.getElementById('game-guy-send');
    const close = document.getElementById('game-guy-target-close');
    const ownCharacter = Object.hasOwn(chancePlayers, character) ? character : 'mario';
    const handlers = new AbortController();
    const listen = { signal: handlers.signal };
    let selected;

    message.textContent = 'Who should go to Game Guy?';
    options.hidden = false;
    confirm.hidden = true;
    close.textContent = 'Cancel';

    renderCharacterOptions(options, (player, id) => {
        selected = id;
        options.hidden = true;
        message.textContent = id === ownCharacter ? 'Go to Game Guy yourself?' : `Send ${player.name} to Game Guy?`;
        confirm.hidden = false;
        confirm.focus();
    }, listen, true);

    confirm.addEventListener('click', () => {
        if (!selected || confirm.hidden) return;
        confirm.hidden = true;
        setSlotItem(slot, 'Item');
        saveState();

        if (selected === ownCharacter) {
            dialog.close();
            playGameGuy();
        } else {
            message.replaceChildren(
                `Have ${chancePlayers[selected].name} open `, actionLabel('Actions'),
                ' and tap ', actionLabel('Game Guy'), ' on their device.'
            );
            close.textContent = 'Done';
            close.focus();
        }
    }, listen);

    dialog.addEventListener('close', () => handlers.abort(), { once: true });
    dialog.showModal();
    options.firstElementChild?.focus();
}

function actionLabel(label) {
    const element = document.createElement('strong');
    element.textContent = label;
    return element;
}

const discardItemConfirmation = document.getElementById('discard-item-confirmation');
// Remember the slot and its item while the discard confirmation is open.
let pendingDiscard;

document.getElementById('discard-item').addEventListener('click', () => {
    if (!itemDetails.open || discardItemConfirmation.open || !activeItemSlot || activeItemSlot.dataset.item === 'Item') return;
    pendingDiscard = { slot: activeItemSlot, item: activeItemSlot.dataset.item };
    discardItemConfirmation.returnValue = '';
    discardItemConfirmation.showModal();
});

discardItemConfirmation.addEventListener('close', () => {
    const discard = pendingDiscard;
    pendingDiscard = null;
    if (discardItemConfirmation.returnValue !== 'yes' || !discard || !itemDetails.open ||
        discard.slot.dataset.item !== discard.item) return;
    setSlotItem(discard.slot, 'Item');
    saveState();
    itemDetails.close();
    discard.slot.focus();
});

document.getElementById('use-item').addEventListener('click', async () => {
    const item = activeItemSlot.dataset.item;
    if (item === 'Custom Mushroom') {
        if (movementPending || rewardRollPending || abilityReveal.open || dicePicker.open) return;
        if (currentTurn >= MAX_TURNS) {
            alert('Game over!');
            return;
        }
        itemDetails.close();
        openDicePicker(activeItemSlot);
        return;
    }

    if (item === 'Red Mushroom' || item === 'Gold Mushroom') {
        pendingMushrooms[item === 'Red Mushroom' ? 'red' : 'gold']++;
        setSlotItem(activeItemSlot, 'Item');
        saveState();
        itemDetails.close();
        renderMovementBonus();
        return;
    }

    // The Game Guy coin is stored under the existing Lucky Charm inventory name.
    if (item === 'Lucky Charm') {
        const dialog = document.getElementById('game-guy-target-dialog');
        if (!dialog || !gameGuyDialog || dialog.open || gameGuyPlaying || rewardRollPending || abilityReveal.open) return;
        itemDetails.close();
        openGameGuyTarget(dialog, activeItemSlot);
        return;
    }

    if (item === 'Warp Block') {
        const dialog = document.getElementById('warp-block-dialog');
        if (!dialog || dialog.open || playerPicker.open) return;
        const slot = activeItemSlot;
        itemDetails.close();
        await useWarpBlock(dialog, slot);
        return;
    }

    if (item === 'Plunder Chest') {
        itemDetails.close();
        openItemPicker('plunder');
        return;
    }

    if (item === 'Item Bag') {
        openItemBag(activeItemSlot);
        return;
    }

    if (item === 'Dueling Glove') {
        const dialog = document.getElementById('dueling-glove-dialog');
        if (dialog && !dialog.open && !rewardRollPending && !abilityReveal.open) {
            itemDetails.close();
            openDuelingGlove(dialog, activeItemSlot);
        }
        return;
    }

    if (item === 'Boo Bell') {
        const dialog = document.getElementById('boo-bell-dialog');
        if (dialog && !dialog.open && !rewardRollPending && !abilityReveal.open) {
            itemDetails.close();
            openBooBell(dialog, activeItemSlot);
        }
        return;
    }

    const genieDialog = item === 'Genie Lamp' ? document.getElementById('genie-lamp-dialog') : null;
    const sprayDialog = item === 'Boo Spray' ? document.getElementById('boo-spray-dialog') : null;
    if ((item === 'Genie Lamp' && !genieDialog) || (item === 'Blue Lamp' && !blueLampSmoke)
        || (item === 'Boo Spray' && !sprayDialog)) return;
    const canBuyStar = genieDialog && Number(document.getElementById('coin_drop_down').value) >= STAR_COST;
    if (genieDialog) {
        genieLampMusic.start();
        if (!canBuyStar && !(await confirmGenieTravel())) {
            genieLampMusic.fadeOut();
            return;
        }
    }

    setSlotItem(activeItemSlot, 'Item');
    saveState();
    itemDetails.close();

    if (item === 'Koopa Card') await collectBankCoins();
    else if (genieDialog) {
        try {
            await playGenieLamp(genieDialog, canBuyStar);
        } finally {
            genieLampMusic.fadeOut();
        }
    } else if (item === 'Blue Lamp') {
        openStarAction(true);
        blueLampMusic.start();
    } else if (sprayDialog) await playBooSpray(sprayDialog);
});

// Close optional dialogs when their backdrop is clicked.
window.addEventListener('click', event => {
    if (event.target.id === 'stats-modal') closeStatsModal();
    else if (event.target.matches('.modal:not(#spaceModal, #hiddenBlockModal)')) {
        event.target.style.display = 'none';
    }
});

});

const gameGuyDialog = document.getElementById('game-guy-game');
let gameGuyPlaying = false;

function luckySevenPayout(player, opponent) {
    if (player === 7) return 10;
    if (player < 7 && (opponent > 7 || player >= opponent)) return 2;
    return 0;
}

async function playGameGuyLuckySeven(counter, selectButton, canCancel) {
    const dialog = document.getElementById('game-guy-lucky-seven');
    const steps = [...dialog.querySelectorAll('.lucky-seven-markers')];
    const startingLine = document.getElementById('lucky-seven-starting-line');
    const player = document.getElementById('lucky-seven-player');
    const opponent = document.getElementById('lucky-seven-opponent');
    const die = document.getElementById('lucky-seven-die');
    const dieFace = document.getElementById('lucky-seven-die-face');
    const status = document.getElementById('lucky-seven-status');
    const roll = document.getElementById('lucky-seven-roll');
    const stop = document.getElementById('lucky-seven-stop');
    const cancel = document.getElementById('lucky-seven-cancel');
    const done = document.getElementById('lucky-seven-done');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const preventDismiss = event => event.preventDefault();
    const tapDie = () => roll.click();

    async function animateRoll() {
        dieFace.textContent = '🎲';
        if (!reducedMotion) dieFace.classList.add('shake');

        try {
            if (diceSound.muted) {
                if (!reducedMotion) await actionDelay(350);
                return;
            }
            const context = getGameAudioContext();
            if (context?.state === 'suspended') context.resume().catch(() => {});
            const handlers = new AbortController();
            const ended = new Promise(resolve => {
                diceSound.addEventListener('ended', resolve, { once: true, signal: handlers.signal });
            });
            try {
                diceSound.currentTime = 0;
                const timeout = Number.isFinite(diceSound.duration) ? diceSound.duration * 1000 + 400 : 1600;
                await Promise.race([
                    diceSound.play().then(() => ended, () => actionDelay(350)),
                    actionDelay(timeout)
                ]);
            } finally {
                handlers.abort();
                diceSound.pause();
            }
        } finally {
            dieFace.classList.remove('shake');
        }
    }

    async function rollAndMove(portrait, from) {
        const face = 1 + Math.floor(Math.random() * 6);
        await animateRoll();
        dieFace.textContent = String.fromCodePoint(0x267F + face);
        status.textContent = `${portrait === player ? 'You rolled' : 'Game Guy rolled'} ${face}.`;
        const destination = from + face;
        for (let step = from + 1; step <= Math.min(destination, 7); step++) {
            steps[step - 1].append(portrait);
            playSnowballSound(false);
            await actionDelay(210);
        }
        if (destination > 7) {
            portrait.hidden = true;
            status.textContent += ' Past step 7!';
        }
        if (!reducedMotion) await actionDelay(400);
        return destination;
    }

    startingLine.append(player, opponent);
    player.src = document.getElementById('character-image').src;
    player.hidden = opponent.hidden = false;
    dieFace.textContent = '🎲';
    die.disabled = false;
    status.textContent = 'Roll to start climbing.';
    roll.textContent = 'Roll';
    roll.hidden = false;
    cancel.hidden = !canCancel;
    stop.hidden = done.hidden = true;
    dialog.addEventListener('cancel', preventDismiss);
    die.addEventListener('click', tapDie);
    dialog.showModal();
    if (!shyGuyMusic.playing) shyGuyMusic.start();

    try {
        if (await selectButton(canCancel ? [roll, cancel] : [roll]) === cancel) return true;
        die.disabled = true;
        roll.hidden = cancel.hidden = true;
        let playerStep = await rollAndMove(player, 0);
        let opponentStep = await rollAndMove(opponent, 0);
        if (opponentStep <= playerStep) opponentStep = await rollAndMove(opponent, opponentStep);

        status.textContent = `You're on step ${playerStep}. ${opponentStep > 7 ? 'Game Guy went past 7.' : `Game Guy is on step ${opponentStep}.`} Roll again or stop?`;
        roll.textContent = 'Roll Again';
        roll.hidden = stop.hidden = false;
        die.disabled = false;
        const choice = await selectButton([roll, stop]);
        die.disabled = true;
        roll.hidden = stop.hidden = true;
        if (choice === roll) playerStep = await rollAndMove(player, playerStep);

        const multiplier = luckySevenPayout(playerStep, opponentStep);
        const balance = Number(counter.value);
        const change = Math.min(MAX_COINS, balance * multiplier) - balance;
        status.textContent = multiplier === 10 ? 'Lucky Seven! Your payout is 10×.'
            : multiplier === 2 ? 'You win! Your payout is 2×.'
            : playerStep > 7 ? 'You went past step 7 and lost your coins.'
            : 'Game Guy finished ahead. You lost your coins.';
        done.hidden = false;
        await selectButton([done]);
        dialog.close();
        shyGuyMusic.fadeOut();
        if (change !== 0) await revealLandingCoins(counter, change);
        return false;
    } finally {
        die.disabled = true;
        die.removeEventListener('click', tapDie);
        dialog.removeEventListener('cancel', preventDismiss);
        if (dialog.open) dialog.close();
    }
}

const rouletteOptions = [
    ['Koopa', 'koopa', 2, 6, '#17854b'],
    ['Bob-omb', 'bobomb', 4, 5, '#284ca3'],
    ['Dry Bones', 'drybones', 8, 4, '#766046'],
    ['Boo', 'boo', 16, 3, '#2383a2'],
    ['Toad', 'toad', 32, 2, '#aa4388'],
    ['Game Guy', 'game_guy', 64, 1, '#b23646']
];
const rouletteSlots = rouletteOptions.flatMap((option, index) => Array(option[3]).fill(index));

async function playGameGuyRoulette(counter, selectButton, canCancel) {
    const dialog = document.getElementById('game-guy-roulette');
    const wheel = document.getElementById('roulette-wheel');
    const options = document.getElementById('roulette-options');
    const result = document.getElementById('roulette-result');
    const cancel = document.getElementById('roulette-cancel');
    const done = document.getElementById('roulette-done');
    const preventDismiss = event => event.preventDefault();
    const slotAngle = 360 / rouletteSlots.length;

    const sectors = rouletteSlots.map((index, slot) =>
        `${rouletteOptions[index][4]} ${slot * slotAngle}deg ${(slot + 1) * slotAngle}deg`
    );
    wheel.style.background = `conic-gradient(${sectors.join(', ')})`;
    wheel.style.transform = 'rotate(0deg)';
    let firstSlot = 0;
    const markers = [];
    const choices = rouletteOptions.map(([name, id, multiplier, slots, color]) => {
        const image = document.createElement('img');
        image.src = `images/${id}_char_select.png`;
        image.alt = '';

        const angle = (firstSlot + slots / 2) * slotAngle * Math.PI / 180;
        firstSlot += slots;
        const marker = image.cloneNode();
        marker.style.left = `${50 + Math.sin(angle) * 32}%`;
        marker.style.top = `${50 - Math.cos(angle) * 32}%`;
        markers.push(marker);

        const button = document.createElement('button');
        button.type = 'button';
        button.style.setProperty('--roulette-color', color);
        button.append(image, `${name} ×${multiplier}`);
        return button;
    });
    wheel.replaceChildren(...markers);
    options.replaceChildren(...choices);
    result.textContent = '';
    cancel.hidden = !canCancel;
    done.hidden = true;
    dialog.addEventListener('cancel', preventDismiss);
    dialog.showModal();
    if (!shyGuyMusic.playing) shyGuyMusic.start();

    try {
        const choice = await selectButton(canCancel ? [...choices, cancel] : choices);
        if (choice === cancel) return true;
        cancel.hidden = true;
        choices.forEach(button => { button.disabled = true; });
        choice.classList.add('roulette-pick');
        result.textContent = 'Spinning...';

        const slot = Math.floor(Math.random() * rouletteSlots.length);
        const winner = rouletteSlots[slot];
        const rotation = 1800 - (slot + .5) * slotAngle;
        const finish = `rotate(${rotation}deg)`;
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            await wheel.animate([{ transform: 'rotate(0deg)' }, { transform: finish }],
                { duration: 2400, easing: 'cubic-bezier(.15,.65,.25,1)' }).finished;
        }
        wheel.style.transform = finish;
        choices[winner].classList.add('roulette-winner');

        const [name, , multiplier] = rouletteOptions[winner];
        const won = choice === choices[winner];
        const balance = Number(counter.value);
        const change = won ? Math.min(MAX_COINS, balance * multiplier) - balance : -balance;
        result.textContent = won ? `${name}! You win ×${multiplier}.` : `${name}! You lost your coins.`;
        done.hidden = false;
        await selectButton([done]);
        dialog.close();
        shyGuyMusic.fadeOut();
        if (change !== 0) await revealLandingCoins(counter, change);
        return false;
    } finally {
        dialog.removeEventListener('cancel', preventDismiss);
        if (dialog.open) dialog.close();
    }
}

async function playGameGuy({ fromLanding = false, fromActions = false } = {}) {
    if (!gameGuyDialog || gameGuyPlaying || (movementPending && !awaitingLanding && !fromLanding) || rewardRollPending || abilityReveal.open) return;
    gameGuyPlaying = true;
    const counter = document.getElementById('coin_drop_down');
    const message = document.getElementById('game-guy-message');
    const chests = document.getElementById('game-guy-chests');
    const afterWin = document.getElementById('game-guy-after-win');
    const keep = document.getElementById('game-guy-keep');
    const double = document.getElementById('game-guy-double');
    const cancel = document.getElementById('game-guy-cancel');
    let canCancel = fromActions;
    const preventDismiss = event => event.preventDefault();

    function selectButton(buttons) {
        const handlers = new AbortController();
        return new Promise(resolve => {
            for (const button of buttons) {
                button.addEventListener('click', () => {
                    handlers.abort();
                    resolve(button);
                }, { signal: handlers.signal });
            }
            buttons[0].focus();
        });
    }

    gameGuyDialog.addEventListener('cancel', preventDismiss);
    try {
        const game = Math.floor(Math.random() * 3);
        if (game === 0) {
            return await playGameGuyLuckySeven(counter, selectButton, fromActions);
        }
        if (game === 1) {
            return await playGameGuyRoulette(counter, selectButton, fromActions);
        }
        while (true) {
            message.textContent = 'Pick a chest. Find Boo and lose all your coins. Find a coin and double them.';
            chests.hidden = false;
            afterWin.hidden = true;
            cancel.hidden = !canCancel;
            if (!gameGuyDialog.open) gameGuyDialog.showModal();
            if (!shyGuyMusic.playing) shyGuyMusic.start();

            const winningChest = Math.random() < .5 ? 0 : 1;
            const buttons = Array.from(chests.querySelectorAll('button'));
            if (canCancel) buttons.push(cancel);
            const choice = await selectButton(buttons);
            if (choice === cancel) return true;
            canCancel = false;
            cancel.hidden = true;
            const won = Number(choice.dataset.chest) === winningChest;
            const balance = Number(counter.value);
            const change = won ? Math.min(balance, MAX_COINS - balance) : -balance;

            gameGuyDialog.close();
            if (!won) {
                shyGuyMusic.fadeOut();
                playBooLaugh();
            }
            await revealCounterChange(counter, change, {
                image: won ? COIN_ICON : BOO_BELL_GHOST_IMAGE,
                largeBoo: !won,
                name: won ? `+${change} Coins` : `Boo takes all ${balance} coins!`,
                revealDuration: 1800,
                coinLanding: true,
                redSpaceLoss: !won
            });

            if (!won) break;
            message.textContent = `You have ${counter.value} coins. Double or nothing?`;
            chests.hidden = true;
            afterWin.hidden = false;
            gameGuyDialog.showModal();
            if (await selectButton([keep, double]) === keep) break;
        }
    } finally {
        shyGuyMusic.fadeOut();
        gameGuyDialog.removeEventListener('cancel', preventDismiss);
        if (gameGuyDialog.open) gameGuyDialog.close();
        gameGuyPlaying = false;
    }
}

document.getElementById('open-game-guy')?.addEventListener('click', async () => {
    actionsMenu.close();
    const canceled = await playGameGuy({ fromActions: true });
    if (canceled) actionsMenu.showModal();
});

const boardMap = document.getElementById('board-map');
const mapView = document.getElementById('board-map-view');
const mapZoomOut = document.getElementById('map-zoom-out');
const mapZoomIn = document.getElementById('map-zoom-in');
const mapPointers = new Map();
const mapMaxZoom = 4;
let mapZoom = 1;

// Keep the map point under the zoom anchor steady as the scale changes.
function setMapZoom(scale, anchorX = mapView.clientWidth / 2, anchorY = mapView.clientHeight / 2) {
    const zoom = Math.max(1, Math.min(mapMaxZoom, scale));
    const ratio = zoom / mapZoom;
    const x = (mapView.scrollLeft + anchorX) * ratio - anchorX;
    const y = (mapView.scrollTop + anchorY) * ratio - anchorY;
    mapZoom = zoom;
    mapView.style.setProperty('--map-zoom', zoom);
    mapView.scrollLeft = x;
    mapView.scrollTop = y;
    mapZoomOut.disabled = zoom <= 1;
    mapZoomIn.disabled = zoom >= mapMaxZoom;
}

function resetMapZoom() {
    setMapZoom(1);
    mapView.scrollLeft = 0;
    mapView.scrollTop = 0;
}

mapZoomOut.addEventListener('click', () => setMapZoom(mapZoom / 1.35));
mapZoomIn.addEventListener('click', () => setMapZoom(mapZoom * 1.35));
document.getElementById('map-zoom-reset').addEventListener('click', resetMapZoom);
boardMap.addEventListener('close', () => {
    mapPointers.clear();
    resetMapZoom();
});

mapView.addEventListener('pointerdown', event => {
    if (event.button !== 0 || mapPointers.size === 2) return;
    mapView.setPointerCapture(event.pointerId);
    mapPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});

mapView.addEventListener('pointermove', event => {
    const previous = mapPointers.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    mapPointers.set(event.pointerId, current);
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;

    if (mapPointers.size === 1) {
        mapView.scrollLeft -= dx;
        mapView.scrollTop -= dy;
        return;
    }

    const other = [...mapPointers].find(([id]) => id !== event.pointerId)[1];
    const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
    if (oldDistance === 0) return;
    const distance = Math.hypot(current.x - other.x, current.y - other.y);
    const rect = mapView.getBoundingClientRect();
    setMapZoom(mapZoom * distance / oldDistance,
        (previous.x + other.x) / 2 - rect.left, (previous.y + other.y) / 2 - rect.top);
    mapView.scrollLeft -= dx / 2;
    mapView.scrollTop -= dy / 2;
});

for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    mapView.addEventListener(event, pointer => mapPointers.delete(pointer.pointerId));
}

const statsModal = document.getElementById('stats-modal');
const editStatsButton = document.getElementById('edit-stats');
const statEditor = document.getElementById('stat-editor');
const statEditorWheel = document.getElementById('stat-editor-wheel');
const statEditorTitle = document.getElementById('stat-editor-title');
const statSetters = {
    'blue-spaces-count': value => { blueSpacesCount = value; },
    'red-spaces-count': value => { redSpacesCount = value; },
    'event-spaces-count': value => { eventSpacesCount = value; },
    'combined-item-spaces-count': value => { itemSpacesAdjustment = value - itemSpacesCount - luckySpacesCount; },
    'total-moves-content': value => { totalMoves = value; },
    'coins-gained-count': value => { coinsGained = value; },
    'current-coins-count': value => {
        setCounterValue(document.getElementById('coin_drop_down'), value);
        lastCoinBalance = value;
    },
    'coins-lost-count': value => { coinsLost = value; },
    'minigame-wins-count': value => { minigameWins = value; },
    'items-gained-count': value => { itemsGained = value; }
};
const coinStatIds = new Set(['coins-gained-count', 'current-coins-count', 'coins-lost-count']);
const statEditButtons = [];
// Holds the active stat, its picker, and the controller for removing picker listeners.
let statEditSession;

function setStatsEditing(enabled) {
    statsModal.classList.toggle('is-editing', enabled);
    editStatsButton.setAttribute('aria-pressed', enabled);
    const label = enabled ? 'Done editing statistics' : 'Edit statistics';
    editStatsButton.setAttribute('aria-label', label);
    editStatsButton.title = label;
    for (const button of statEditButtons) button.disabled = !enabled;
}

function openStatEditor(id, label, current) {
    if (movementPending || rewardRollPending || gameGuyPlaying || statEditor.open) return;
    const step = coinStatIds.has(id) ? COIN_WHEEL_STEP : 1;
    const max = id === 'current-coins-count' ? MAX_COINS : Math.max(step * 100, current + step * 50);
    const amounts = [0];
    // Keep the current value selectable even when the coin balance is off the five-coin grid.
    for (let value = current % step || step; value <= max; value += step) amounts.push(value);
    if (id === 'current-coins-count' && amounts.at(-1) !== max) amounts.push(max);

    closeStatsModal();
    statEditorTitle.textContent = `Edit ${label}`;
    statEditor.showModal();
    const controller = new AbortController();
    const selector = setupNumberWheel(statEditorWheel, amounts, amounts.indexOf(current), controller.signal);
    statEditSession = { id, selector, controller };
    statEditorWheel.focus({ preventScroll: true });
}

for (const id of Object.keys(statSetters)) {
    const count = document.getElementById(id);
    const term = count.parentElement.querySelector('dt');
    const label = term.textContent.trim();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stat-edit-target';
    button.disabled = true;
    button.setAttribute('aria-label', `Edit ${label}`);
    button.append(...term.childNodes);
    const pencil = document.createElement('i');
    pencil.className = 'fa-solid fa-pen stat-tile-pencil';
    pencil.setAttribute('aria-hidden', 'true');
    button.append(pencil);
    term.append(button);
    statEditButtons.push(button);
    button.addEventListener('click', () => openStatEditor(id, label, Number(count.textContent)));
}

editStatsButton.addEventListener('click', () => {
    const enabled = editStatsButton.getAttribute('aria-pressed') !== 'true';
    setStatsEditing(enabled);
    if (enabled && editStatsButton.matches(':focus-visible')) statEditButtons[0].focus();
});

statEditor.querySelector('form').addEventListener('submit', event => {
    if (event.submitter?.value !== 'save' || !statEditSession) return;
    const { id, selector } = statEditSession;
    statSetters[id](selector.read());
    saveState();
});

statEditor.addEventListener('close', () => {
    statEditSession?.controller.abort();
    statEditSession = null;
    openStatsModal();
    editStatsButton.focus({ preventScroll: true });
});

for (const dialog of document.querySelectorAll('dialog:has(button[data-modal-dismiss])')) {
    const bar = document.createElement('div');
    bar.className = 'dialog-dismiss-bar';
    bar.hidden = true;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'modal-close-button';
    close.textContent = '\u00d7';
    bar.append(close);
    dialog.prepend(bar);

    function availableDismissal() {
        if (!dialog.open) return;
        return Array.from(dialog.querySelectorAll('button[data-modal-dismiss]')).find(button =>
            !button.matches(':disabled') && !button.closest('[hidden], [inert]')
            && button.getClientRects().length > 0 && getComputedStyle(button).visibility === 'visible'
        );
    }

    close.addEventListener('click', () => availableDismissal()?.click());
    // A MutationObserver runs when the watched DOM attributes change. Here it keeps the
    // dialog’s X button in sync with whichever dismissal action is currently available.
    new MutationObserver(() => {
        const target = availableDismissal();
        const hidden = !target;
        if (bar.hidden !== hidden) bar.hidden = hidden;
        if (target) {
            close.setAttribute('aria-label', target.dataset.modalDismiss);
            close.title = target.dataset.modalDismiss;
        }
    }).observe(dialog, {
        subtree: true,
        attributes: true,
        attributeFilter: ['open', 'hidden', 'disabled', 'inert', 'class', 'style', 'data-modal-dismiss']
    });
}
