let moveDice = document.querySelectorAll(".dice-wrapper");
const itemSlots = Array.from(document.querySelectorAll('.item-slot'));
let totalMoves = 0;
let lastMovementRoll = null;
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
let starSpacesCount = 0;
let bankSpacesCount = 0;
let chanceSpacesCount = 0;
const MAX_TURNS = 10;
const FINAL_TURNS = 5;
const MAX_COINS = 999;
const COIN_ICON = 'images/coin.svg';
const RED_COIN_ICON = 'images/redCoin.svg';
let currentTurn = 0;
let movementPending = false;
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

function saveState() {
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
        starSpacesCount,
        bankSpacesCount,
        chanceSpacesCount,

        // other game state
        selectedSpace,
        currentTurn,
        totalMoves,
        lastMovementRoll,
        selectedAbility,
        activePlayers,
        items: itemSlots.map(slot => slot.dataset.item),

        // dropdowns (guarded if elements not present yet)
        turnValue: document.getElementById('turn_drop_down')?.value ?? null,
        starValue: document.getElementById('star_drop_down')?.value ?? null,
        coinValue: document.getElementById('coin_drop_down')?.value ?? null,
    };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error('saveState failed:', e);
    }
}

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
        starSpacesCount   = state.starSpacesCount   ?? 0;
        bankSpacesCount   = state.bankSpacesCount   ?? 0;
        chanceSpacesCount = state.chanceSpacesCount ?? 0;

        selectedSpace = state.selectedSpace === 'boo' ? null : state.selectedSpace ?? null;
        currentTurn = Math.min(MAX_TURNS, Number(state.turnValue ?? state.currentTurn) || 0);
        totalMoves    = state.totalMoves    ?? 0;
        lastMovementRoll = state.lastMovementRoll ?? null;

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
    } catch (e) {
        console.error('loadState failed (clearing saved state):', e);
        localStorage.removeItem(STORAGE_KEY);
    }
}

function resetGameState() {
    blueSpacesCount = redSpacesCount = eventSpacesCount = luckySpacesCount = itemSpacesCount = 0;
    bowserSpacesCount = gameguySpacesCount = battleSpacesCount = starSpacesCount = 0;
    bankSpacesCount = chanceSpacesCount = 0;
    selectedSpace = null;
    currentTurn = 0;
    totalMoves = 0;
    lastMovementRoll = null;
    selectedAbility = null;
    activePlayers = [];
    renderAbilitySlot();

    // reset UI
    updateStatsOnPage();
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

const movementBadgeImages = [null, ...moveDiceImages.slice(1).map(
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
            if (modal.style.display !== 'block') return;

            const space = option.dataset.spaceType;
            selectedSpace = space;
            modal.style.display = 'none';
            updateStats();

            const hasHiddenBlock = space === 'blue' && Math.random() < 1 / 8;
            await applyLandingEffect(space);
            if (hasHiddenBlock) {
                await new Promise(resolve => setTimeout(resolve, 500));
                hiddenBlockModal.style.display = 'flex';
            }
            movementPending = false;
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
    document.getElementById('stats-modal').style.display = 'block';
}

function closeStatsModal() {
    document.getElementById('stats-modal').style.display = 'none';
}

// Function to set the default image based on the selected roll type
function setDefaultImage() {
    const defaultImage = defaultImages[rollType];
    document.querySelector("#die-0").setAttribute("src", defaultImage);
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

// Function to display the modal
function showSpacesModal() {
    const modal = document.getElementById('spaceModal');
    modal.style.display = 'block';
}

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
    if (movementPending) {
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
    if (movementPending) return;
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
    const value = lastMovementRoll?.value;
    const face = Number.isInteger(value) ? movementBadgeImages[value] : null;
    badge.hidden = !face;
    if (face) {
        badge.src = face;
        badge.alt = `Last movement roll: ${lastMovementRoll.value}`;
    } else {
        badge.removeAttribute('src');
        badge.alt = '';
    }
}

function recordMovementRoll(value, image) {
    totalMoves += value;
    lastMovementRoll = { value };
    renderLastMovementRoll();
    document.querySelector('#die-0').src = image;
}

function rollMovementDice(sides, getFace) {
    if (movementPending) return;
    if (currentTurn >= MAX_TURNS) {
        alert('Game over!');
        return;
    }

    movementPending = true;
    shakeDice();
    setTimeout(() => {
        const value = Math.floor(Math.random() * sides) + 1;
        const die = document.getElementById('die-0');
        die.dataset.value = value;
        recordMovementRoll(value, getFace(value));
        die.style.visibility = 'visible';
        currentTurn++;
        updateTurnDropdown();
        saveState();
    }, 1250);
    setTimeout(showSpacesModal, 3000);
}

const landingDice = {
    lucky: 'lucky',
    item: 'toadShop',
    bowser: 'bowser'
};

async function applyLandingEffect(space) {
    const coinCounter = document.getElementById('coin_drop_down');
    if (space === 'blue' || space === 'red') {
        const amount = currentTurn > MAX_TURNS - FINAL_TURNS ? 10 : 5;
        const earnsCoins = space === 'blue' || selectedAbility === 'color-blind';
        await revealLandingCoins(coinCounter, earnsCoins ? amount : -amount);
    } else if (Object.hasOwn(landingDice, space)) {
        setRollType(landingDice[space]);
    } else if (space === 'bank') {
        const amount = await askBankPayout();
        if (amount > 0) await revealLandingCoins(coinCounter, amount);
    } else if (space === 'chance') {
        await playChanceTime();
    } else if (space === 'event') {
        await playSnowballEvent();
    }
}

const SNOWBALL_SURGE_MULTIPLIER = 2.4;
const SNOWBALL_JUMP_MS = 560;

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

    const track = document.getElementById('snowball-track');
    const ball = document.getElementById('snowball');
    const player = document.getElementById('snowball-player');
    const instructions = document.getElementById('snowball-instructions');
    const result = document.getElementById('snowball-result');
    const start = document.getElementById('start-snowball');
    const practice = document.getElementById('practice-snowball');
    const retry = document.getElementById('retry-snowball');
    const done = document.getElementById('done-snowball');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let jump;
    let spin;
    let canJump = false;

    function jumpOnce() {
        if (!canJump || (jump && jump.playState !== 'finished')) return;
        jump?.cancel();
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
                const pose = getComputedStyle(player).transform;
                jump?.cancel();
                spin = player.animate(reduceMotion ? [{ opacity: 1 }, { opacity: .35 }] : [
                    { transform: pose, opacity: 1 },
                    { transform: 'translate(-24px, -30px) rotate(-220deg)', opacity: 1, offset: .4 },
                    { transform: 'translate(-100px, 20px) rotate(-720deg) scale(.5)', opacity: 0 }
                ], { duration: reduceMotion ? 180 : 620, easing: 'ease-out', fill: 'forwards' });
                await spin.finished;
                break;
            }
        }
        track.disabled = true;
        instructions.textContent = '';
        result.textContent = isPractice
            ? (cleared ? 'Nice jumps! You cleared all three snowballs.' : 'The snowball hit you. Try again?')
            : (cleared ? 'Nice jumps! Stay on your space.' : 'You were hit by the snowball. Move back to the nearest corner event space behind you.');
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
        const rotation = reduceMotion ? 0 : -900;
        const motion = ball.animate([
            { transform: 'translateX(0)' },
            {
                transform: `translateX(${-radius}px) rotate(${rotation * radius / totalDistance}deg)`,
                offset: slowMs / duration
            },
            { transform: `translateX(${-totalDistance}px) rotate(${rotation}deg)` }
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
    dialog.addEventListener('keydown', onJumpKey);
    dialog.addEventListener('pointerdown', onTap);
    track.addEventListener('click', onJumpClick);
    dialog.showModal();

    try {
        let choice = await showMenu();
        while (choice === practice) {
            await runRound(true);
            choice = await chooseButton(retry, done) === retry ? practice : await showMenu();
        }
        await runRound(false);
        await chooseButton(done);
    } finally {
        spin?.cancel();
        track.removeEventListener('click', onJumpClick);
        dialog.removeEventListener('pointerdown', onTap);
        dialog.removeEventListener('keydown', onJumpKey);
        dialog.removeEventListener('cancel', preventDismiss);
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
const starAction = document.getElementById('star-action');
const starDraw = document.getElementById('draw-star-location');
const starResult = document.getElementById('star-action-result');
const starHint = document.getElementById('star-action-hint');
const starTrack = document.getElementById('star-space-track');
const starWinner = document.getElementById('star-winning-space');
const starFlight = document.getElementById('star-flight');
const closeStar = document.getElementById('close-star-action');
let starAnimating = false;
const booAction = document.getElementById('boo-action');
const booHint = document.getElementById('boo-action-hint');
const booStatus = document.getElementById('boo-action-status');
const booTimeLeft = document.getElementById('boo-time-left');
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
let booDeadline = 0;
let booHits = 0;
let booPosition = -1;
let booFeedbackTimer;
let booAudioContext;

document.getElementById('open-actions').addEventListener('click', () => {
    if (!movementPending && !rewardRollPending && !booBusy) actionsMenu.showModal();
});

document.getElementById('open-star-action').addEventListener('click', () => {
    actionsMenu.close();
    starAction.classList.remove('has-fullscreen-rays');
    starDraw.disabled = false;
    starDraw.style.visibility = '';
    starHint.textContent = 'Tap the star to reveal its next blue space.';
    starTrack.hidden = true;
    starWinner.hidden = true;
    starFlight.hidden = true;
    starResult.textContent = '';
    closeStar.disabled = false;
    starAction.showModal();
    starDraw.focus();
});

starAction.addEventListener('cancel', event => {
    if (starAnimating) event.preventDefault();
});

starDraw.addEventListener('click', async () => {
    if (starDraw.disabled) return;
    starAnimating = true;
    starDraw.disabled = true;
    closeStar.disabled = true;

    const nextSpace = 1 + Math.floor(Math.random() * 52);
    const firstSpace = Math.min(48, Math.max(1, nextSpace - 2));
    const tiles = Array.from({ length: 5 }, () => document.createElement('span'));
    const landingTile = tiles[nextSpace - firstSpace];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
        starHint.textContent = 'Choosing the next blue space…';
        starTrack.replaceChildren(...tiles);
        starTrack.hidden = false;
        const start = starDraw.querySelector('img').getBoundingClientRect();
        const landing = landingTile.getBoundingClientRect();
        starDraw.style.visibility = 'hidden';

        if (!reducedMotion) {
            starTrack.animate([{ opacity: 0 }, { opacity: 0, offset: .24 }, { opacity: 1 }], 700);
            starFlight.style.left = `${start.left}px`;
            starFlight.style.top = `${start.top}px`;
            starFlight.style.width = `${start.width}px`;
            starFlight.hidden = false;
            const dx = landing.left + landing.width / 2 - start.left - start.width / 2;
            const dy = landing.top + landing.height / 2 - start.top - start.height / 2;
            const arc = Array.from({ length: 13 }, (_, index) => {
                const progress = index / 12;
                const lift = Math.min(70, start.top * .4) * 4 * progress * (1 - progress);
                const scale = 1 - .62 * progress;
                return { transform: `translate(${dx * progress}px, ${dy * progress - lift}px) rotate(${720 * progress}deg) scale(${scale})` };
            });
            await starFlight.animate(arc, { duration: 1050, easing: 'ease-in-out', fill: 'forwards' }).finished;
            landingTile.textContent = nextSpace;
            landingTile.classList.add('is-star-landing');
            await actionDelay(240);
            starFlight.getAnimations().forEach(animation => animation.cancel());
        }

        starFlight.hidden = true;
        starTrack.hidden = true;
        starWinner.textContent = nextSpace;
        starWinner.hidden = false;
        const winner = starWinner.getBoundingClientRect();
        starAction.style.setProperty('--ray-origin-y', `${(winner.top + winner.height / 2) / window.innerHeight * 100}%`);
        starAction.classList.add('has-fullscreen-rays');
        if (!reducedMotion) {
            const x = landing.left + landing.width / 2 - winner.left - winner.width / 2;
            const y = landing.top + landing.height / 2 - winner.top - winner.height / 2;
            starWinner.animate([
                { transform: `translate(${x}px, ${y}px) scale(${landing.width / winner.width})` },
                { transform: 'translate(0, 0) scale(1)' }
            ], { duration: 520, easing: 'cubic-bezier(.2,.75,.25,1)' });
        }
        starHint.textContent = 'Next star location';
        starResult.textContent = `Blue space #${nextSpace}`;
    } finally {
        starFlight.hidden = true;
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
    booTimeLeft.hidden = true;
    startBoo.hidden = immune;
    if (practiceBoo) practiceBoo.hidden = false;
    if (retryBoo) retryBoo.hidden = true;
    if (doneBoo) doneBoo.hidden = true;
    closeBoo.hidden = false;
    closeBoo.textContent = immune ? 'Done' : 'Cancel';
}

document.getElementById('open-boo-action').addEventListener('click', () => {
    actionsMenu.close();
    resetBooMenu();
    booAction.showModal();
});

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
    if (hits >= 14) return 15;
    if (hits >= 7) return 20;
    return 25;
}

function playBooTapSound(correct) {
    if (document.getElementById('diceAudio').muted) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    booAudioContext ??= new AudioContext();
    const context = booAudioContext;
    const play = () => {
        if (!booDeadline || document.getElementById('diceAudio').muted) return;
        const start = context.currentTime;
        const tone = context.createOscillator();
        const volume = context.createGain();
        tone.type = correct ? 'sine' : 'triangle';
        tone.frequency.setValueAtTime(correct ? 520 : 340, start);
        tone.frequency.exponentialRampToValueAtTime(correct ? 780 : 205, start + (correct ? .055 : .065));
        volume.gain.setValueAtTime(.001, start);
        volume.gain.exponentialRampToValueAtTime(correct ? .11 : .25, start + .008);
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
        booTimeLeft.textContent = '5 s left';
        booTimeLeft.hidden = false;
        booBoard.hidden = false;

        for (const beat of ['5', '4', '3', '2', '1']) {
            booStatus.textContent = beat;
            await actionDelay(1000);
        }

        booStatus.textContent = 'Go!';
        booDeadline = performance.now() + BOO_ROUND_MS;
        targets.forEach(target => { target.disabled = false; });
        booTarget.focus({ preventScroll: true });
        const timer = setInterval(() => {
            booTimeLeft.textContent = `${Math.max(0, Math.ceil((booDeadline - performance.now()) / 1000))} s left`;
        }, 100);

        await actionDelay(BOO_ROUND_MS);
        booDeadline = 0;
        clearInterval(timer);
        clearTimeout(booFeedbackTimer);
        delete booAction.dataset.feedback;

        const requestedLoss = booCoinCharge(booHits);
        if (practice) {
            const feedback = { 25: 'Not great!', 20: 'Not bad!', 15: 'Great job!' };
            booTimeLeft.hidden = true;
            booBoard.hidden = true;
            booStatus.textContent = `${feedback[requestedLoss]} Boo would take ${requestedLoss} coins.`;
            booHint.hidden = true;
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
            revealDuration: 1800,
            coinLanding: true,
            redSpaceLoss: true
        };
        if (loss > 0) await revealCounterChange(counter, -loss, reveal);
        else await showRewardReveal(reveal);
    } finally {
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

function selectActivePlayers() {
    const selected = new Set(activePlayers);
    const pageCharacter = new URLSearchParams(location.search).get('character');
    if (!selected.size && Object.hasOwn(chancePlayers, pageCharacter)) selected.add(pageCharacter);

    playerOptions.replaceChildren();
    for (const [id, player] of Object.entries(chancePlayers)) {
        const button = document.createElement('button');
        const portrait = document.createElement('img');
        button.type = 'button';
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
const chanceReels = Array.from(chanceDialog.querySelectorAll('.chance-reel'));

chanceDialog.addEventListener('cancel', event => event.preventDefault());

function spinChanceReel(reel, entries) {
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
    chanceStatus.textContent = `Tap to stop the ${reel.dataset.role} reel.`;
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

const BANK_COIN_STEP = 5;
const LAST_BANK_ROW = Math.floor(MAX_COINS / BANK_COIN_STEP);
const bankPayout = document.getElementById('bank-payout');
const bankWheel = document.getElementById('bank-coin-wheel');
let selectedBankRow = 0;

function centeredBankRow() {
    const rowHeight = bankWheel.firstElementChild.getBoundingClientRect().height;
    return Math.max(0, Math.min(LAST_BANK_ROW, Math.round(bankWheel.scrollTop / rowHeight)));
}

function updateBankSelection(row) {
    bankWheel.children[selectedBankRow].setAttribute('aria-selected', 'false');
    const option = bankWheel.children[row];
    option.setAttribute('aria-selected', 'true');
    bankWheel.setAttribute('aria-activedescendant', option.id);
    selectedBankRow = row;
}

function scrollBankWheelTo(row) {
    const rowHeight = bankWheel.firstElementChild.getBoundingClientRect().height;
    bankWheel.scrollTop = row * rowHeight;
    updateBankSelection(row);
}

bankPayout.addEventListener('cancel', event => event.preventDefault());
bankWheel.addEventListener('scroll', () => {
    if (bankPayout.open) updateBankSelection(centeredBankRow());
}, { passive: true });
bankWheel.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option) scrollBankWheelTo(Number(option.textContent) / BANK_COIN_STEP);
});
bankWheel.addEventListener('keydown', event => {
    const offsets = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 };
    let row;
    if (event.key === 'Home') row = 0;
    else if (event.key === 'End') row = LAST_BANK_ROW;
    else if (Object.hasOwn(offsets, event.key)) {
        row = Math.max(0, Math.min(LAST_BANK_ROW, centeredBankRow() + offsets[event.key]));
    } else return;

    event.preventDefault();
    scrollBankWheelTo(row);
});

function askBankPayout() {
    if (!bankWheel.childElementCount) {
        const options = document.createDocumentFragment();
        for (let row = 0; row <= LAST_BANK_ROW; row++) {
            const amount = row * BANK_COIN_STEP;
            const option = document.createElement('div');
            option.id = `bank-amount-${amount}`;
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', 'false');
            option.textContent = amount;
            options.append(option);
        }
        bankWheel.append(options);
    }

    bankPayout.showModal();
    scrollBankWheelTo(0);
    return new Promise(resolve => {
        bankPayout.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            const amount = centeredBankRow() * BANK_COIN_STEP;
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
        case 'star': starSpacesCount ++; break;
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


function updateStatsOnPage() {
    // Update the statistics on the stats page
    const blueSpacesElement = document.getElementById('blue-spaces-count');
    const redSpacesElement = document.getElementById('red-spaces-count');
    const eventSpacesElement = document.getElementById('event-spaces-count');
    const luckySpacesElement = document.getElementById('lucky-spaces-count');
    const itemSpacesElement = document.getElementById('item-spaces-count');
    const bowserSpacesElement = document.getElementById('bowser-spaces-count');
    const gameguySpacesElement = document.getElementById('gameguy-spaces-count');
    const battleSpacesElement = document.getElementById('battle-spaces-count');
    const starSpacesElement = document.getElementById('star-spaces-count');
    const bankSpacesElement = document.getElementById('bank-spaces-count');
    const chanceSpacesElement = document.getElementById('chance-spaces-count');

    blueSpacesElement.textContent = blueSpacesCount;
    redSpacesElement.textContent = redSpacesCount;
    eventSpacesElement.textContent = eventSpacesCount;
    luckySpacesElement.textContent = luckySpacesCount;
    itemSpacesElement.textContent = itemSpacesCount;
    bowserSpacesElement.textContent = bowserSpacesCount;
    gameguySpacesElement.textContent = gameguySpacesCount;
    battleSpacesElement.textContent = battleSpacesCount;
    starSpacesElement.textContent = starSpacesCount;
    bankSpacesElement.textContent = bankSpacesCount;
    chanceSpacesElement.textContent = chanceSpacesCount;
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
    rollItemOrCoinDice(diceLucky, diceLuckySpaceImages, luckyCoinAmounts);
}

function rollItemOrCoinDice(outcomes, images, coinAmounts = {}) {
    if (rewardRollPending || abilityReveal.open || diceEvent.open) return;

    rewardRollPending = true;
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
            rewardRollPending = false;
        }
    }, 1250);
}

function rollToadShopDice() {
    rollItemOrCoinDice(toadShopDice, diceToadShopImages);
}

function rollBowserShopDice() {
    rollItemOrCoinDice(bowserShopDice, diceBowserShopImages);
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

function showDiceEvent(image, { name, description }) {
    document.getElementById('dice-event-image').src = image;
    document.getElementById('dice-event-title').textContent = name;
    document.getElementById('dice-event-description').textContent = description;
    diceEvent.showModal();
}

function rollBowserOutcome(outcomes, images) {
    if (rewardRollPending || abilityReveal.open || diceEvent.open) return;

    rewardRollPending = true;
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
                name: `${amount > 0 ? '+' : '-'}${Math.abs(amount)} ${unit}`
            });
        } finally {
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

function rollBattleDice() {
    shakeDice();
    setTimeout(function () {
        let randomIndex = Math.floor(Math.random() * battleDice.length);
        let selectedBattle = battleDice[randomIndex];
        console.log(selectedBattle);
        // Set the dice image source
        document.querySelector("#die-0").setAttribute("src", battleDiceImages[selectedBattle]);
        // Make the dice image visible
        document.querySelector("#die-0").style.visibility = "visible";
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
    abilitySlot.setAttribute('aria-label', ability ? `Ability: ${ability.name}` : 'Roll a random ability');
}

// Start loading game artwork as soon as the asset tables are available.
const gameImageSources = new Set([
    COIN_ICON,
    RED_COIN_ICON,
    ...Object.values(defaultImages),
    ...moveDiceImages,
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

async function revealCounterChange(counter, amount, reveal) {
    await showRewardReveal({ ...reveal, destination: counter });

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

async function revealItemReward(item, reveal) {
    let slot = itemSlots.find(itemSlot => itemSlot.dataset.item === 'Item');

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

async function showRewardReveal({ image, name, destination, origin, chooseDestination, revealDuration = 3000, coinLanding = false, redSpaceLoss = false }) {
    abilityRevealImage.src = image;
    abilityRevealName.textContent = name;
    abilityReveal.classList.toggle('is-hidden-block-reward', Boolean(origin));
    abilityReveal.classList.toggle('is-coin-landing', coinLanding);
    abilityReveal.classList.add('has-fullscreen-rays');
    abilityReveal.classList.toggle('is-red-space-loss', redSpaceLoss);
    abilityReveal.style.setProperty('--reward-ray-duration', `${revealDuration}ms`);
    abilityReveal.showModal();

    const rect = abilityRevealImage.getBoundingClientRect();
    abilityReveal.style.setProperty('--ray-origin-y', `${(rect.top + rect.height / 2) / window.innerHeight * 100}%`);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flight;
    try {
        if (reducedMotion) {
            if (!chooseDestination) await new Promise(resolve => setTimeout(resolve, 1000));
        } else {
            const start = abilityRevealImage.getBoundingClientRect();
            const initialTransform = origin
                ? `translate(${origin.x - start.left - start.width / 2}px, ${origin.y - start.top - start.height / 2}px) scale(${origin.width / start.width * .85})`
                : 'scale(.4)';
            await abilityRevealImage.animate([
                { transform: initialTransform },
                { transform: 'scale(1)', offset: origin ? .24 : coinLanding ? .3 : .8 },
                { transform: 'scale(1)' }
            ], { duration: revealDuration, easing: 'ease-out' }).finished;
        }

        if (chooseDestination) destination = await chooseDestination();
        if (!destination || reducedMotion) return;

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
        abilityReveal.classList.remove('is-settling', 'is-hidden-block-reward', 'is-coin-landing', 'has-fullscreen-rays', 'is-red-space-loss');
        flight?.cancel();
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
    abilityDetails.showModal();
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
    lucky: 'Lucky Dice',
    // character: 'Character Dice',
    cursed: 'Cursed Dice',
    bowser: 'Bowser Dice',
    bowserFury: 'Bowser Fury Dice',
    toadShop: 'Toad Shop Dice',
    bowserShop: 'Bowser Shop Dice',
    // block: 'Hidden Block Dice',
    mini: 'Mini Dice',
    battle: 'Battle Dice',
    // chance: 'Chance Dice',
};

document.getElementById('open-dice-picker').addEventListener('click', () => {
    if (rewardRollPending) return;
    dicePicker.showModal();
});

for (const [type, label] of Object.entries(diceChoices)) {
    const option = document.createElement('button');
    option.type = 'button';

    const image = document.createElement('img');
    image.src = defaultImages[type];
    image.alt = '';
    option.append(image, label);

    option.addEventListener('click', () => {
        setRollType(type);
        dicePicker.close();
    });

    diceOptions.append(option);
}

function setRollType(value) {
    rollType = value;
    setDefaultImage();
    // Display all images after changing the roll type
    displayDiceThumbnailImages(getCurrentDiceImages());
}

// Initially set the default image
setDefaultImage();

function rollDice() {
    setTimeout(function () {
        if (movementPending || rewardRollPending || abilityReveal.open || diceEvent.open) return;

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
    const baseAngle = totalImages % 2 === 0 ? -Math.PI / totalImages : -Math.PI / 2;

    let index = 0;
    for (const key in imageObject) {
        if (imageObject.hasOwnProperty(key)) {
            const imageUrl = imageObject[key];

            // Calculate position for each image
            const angle = baseAngle + (index / totalImages) * 2 * Math.PI;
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
    'Red Mushroom': 'Adds 5 to your roll.',
    'Gold Mushroom': 'Adds 10 to your roll.',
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
    'Item Bag': 'Gain three items using the Toad Shop Dice &/or Bowser Shop Dice.',
    'Lucky Charm': 'Make any player, including yourself, compete against Game Guy.'
    // Add descriptions for other items
};

const itemPicker = document.getElementById('item-picker');
const itemDetails = document.getElementById('item-details');
const itemOptions = document.getElementById('item-options');
let activeItemSlot;

itemSlots.forEach(slot => {
    slot.addEventListener('click', () => {
        activeItemSlot = slot;
        const item = slot.dataset.item;
        if (item === 'Item') {
            itemPicker.showModal();
            return;
        }

        document.getElementById('item-name').textContent = item;
        document.getElementById('item-description').textContent = itemDescriptions[item];
        itemDetails.showModal();
    });
});

for (const item of Object.keys(itemImages)) {
    if (item === 'Item') continue;

    const option = document.createElement('button');
    option.type = 'button';

    const image = document.createElement('img');
    image.src = itemImages[item];
    image.alt = '';
    option.setAttribute('aria-label', item);
    option.append(image);

    option.addEventListener('click', () => {
        setSlotItem(activeItemSlot, item);
        saveState();
        itemPicker.close();
    });

    itemOptions.append(option);
}

document.getElementById('use-item').addEventListener('click', () => {
    setSlotItem(activeItemSlot, 'Item');
    saveState();
    itemDetails.close();
});

// Close optional dialogs when their backdrop is clicked.
window.addEventListener('click', event => {
    if (event.target.matches('.modal:not(#spaceModal, #hiddenBlockModal)')) {
        event.target.style.display = 'none';
    }
});

});
