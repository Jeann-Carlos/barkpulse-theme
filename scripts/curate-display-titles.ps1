$ErrorActionPreference = 'Stop'

$store = 'j0qyeq-un.myshopify.com'
$titles = [ordered]@{
  'truelove-pet-adjustable-safety-reflective-nylon-harness-for-big-medium-large-dogs' = 'Truelove Adjustable Reflective Nylon Dog Harness'
  'dog-rope-traction-rope-dog-leash-large-and-small-dog-walking-vest-style-pet-supplies' = 'Vest-Style Rope Dog Leash & Harness'
  'original-airtag-case-leather-dog-cat-traction-collar-for-airtags-location-tracker-pet-anti-lost-device-dog-accessories' = 'Leather AirTag Collar & Holder'
  'dog-walking-traction-rope-lengthened-and-bold-dog-training-running-traction-rope' = 'Long Dog Training & Running Leash'
  'bells-cat-collars-dog-collars-dog-collars-collars-newborn-pet-recognition-circles' = 'Bell Collar for Cats & Small Dogs'
  'nylon-led-pet-dog-luminous-collar-night-safety-flashing-glow-in-dark-dog-cat-leash-adjustable-pet-supplies' = 'Adjustable LED Light-Up Pet Collar'
  'reflective-collar-waterproof-holder-case-for-airtag-air-tag-airtags-protective-cover-cat-dog-kitten-puppy-nylon-collar' = 'Reflective Nylon AirTag Collar'
  'dog-leash-retractable-leash-and-dog-collar-spotlight-automatic-pet-dog-cat-traction-rope-for-small-medium-dogs-pet-product' = 'Retractable Dog Leash & Collar Set with Light'
  'reflective-dog-leash-nylon-pet-dog-leash-rope-for-small-medium-large-dogs-walking-training-pet-suppiles' = 'Reflective Nylon Dog Leash'
  'dog-antibite-collar-female-m-traction-rope-bully-pit-bull-cathrow-rivet-chain' = 'Rivet Chain Dog Collar & Leash Set'
  'professional-pet-life-vest-swimming-clothes-dog-outdoor-supplies-large-dog-buoyancy-swimsuit' = 'Dog Life Vest for Large Dogs'
  'tiger-stripe-pet-bandana-orange-black-animal-print-dog-bandana-for-cats-dogs' = 'Orange & Black Tiger Stripe Pet Bandana'
  'pet-dog-and-cat-costume-cute-hot-dog-sandwich-costume-funny-hot-dog-clothes-cat-costume' = 'Hot Dog Costume for Dogs & Cats'
  'cross-border-hot-sale-pet-clothes-four-seasons-four-legged-pet-clothing-pajamas-jumpsuit-dog-clothing-global-one-piece-dropshipping' = 'Four-Leg Dog Pajama Jumpsuit'
  'waterproof-dog-clothes-winter-dog-coat-with-harness-warm-pet-clothing-big-dog-jacket-chihuahua-labrador-coat-costume' = 'Winter Dog Coat with Harness'
  'pet-warm-dog-cotton-padded-clothes-fleece-lined-thickened-reflective-gallus' = 'Fleece-Lined Reflective Dog Coat'
  'halloween-pet-costume-pet-dog-funny-clothes-adjustable-dog-cosplay-costume-scary-costume-party-gatherings' = 'Adjustable Halloween Dog Costume'
  'cute-fruit-dog-clothes-for-small-dogs-hoodies-winter-warm-fleece-pet-clothing-puppy-cat-costume-coat-for-french-chihuahua-outfit' = 'Fruit-Pattern Fleece Hoodie for Small Dogs'
  'foldable-dog-house-pet-cat-bed-winter-dog-villa-sleep-kennel-removable-nest-warm-enclosed-cave-sofa-pets-supplies' = 'Foldable Enclosed Dog & Cat Bed'
  'pet-ice-silk-pad-summer-cooling-pad-for-sofa-breathable-and-anti-slip-anti-biting-dog-bed-ice-pad-summer-coolness-dog-pad' = 'Ice-Silk Cooling Pet Mat'
  'suitable-for-indoor-and-outdoor-non-slip-sole-dog-cat-winter-plush-pet-bed-comfortable-sleep' = 'Plush Non-Slip Winter Pet Bed'
  'dog-cooling-mat-summer-pets-cold-bed-extra-large-for-small-big-dogs-pet-accessories-cat-durable-blanket-sofa-cat-ice-pad-blanket-pet-products' = 'Extra-Large Dog Cooling Mat'
  'summer-cooling-pet-water-bed-cushion-ice-pad-dog-sleeping-square-mat-for-puppy-dogs-cats-pet-kennel-cool-cold' = 'Water-Filled Cooling Pet Mat'
  'waterproof-dog-bed-pet-sleeping-mat-small-medium-big-large-dog-cat-pet-sofas-beds-kennel-house-pets-products-mattresses-supplies' = 'Waterproof Dog & Cat Sleeping Mat'
  'wooden-pet-bed-kennel-dogs-and-cats-bed-luxury-cat-bed-pet-safety-bed-bed-small-size-medium-dog' = 'Removable Wooden Pet Bed'
  'automatic-pet-feeder-smart-food-dispenser-for-cats-dogs-timer-stainless-steel-bowl-auto-dog-cat-pet-feeding-pets-supplies' = 'Automatic Pet Feeder with Stainless Steel Bowl'
  'rolling-ball-ball-for-dogs-doggie-ball-interactive-dog-smart-ball-toy-interactive-cat-ball-toy-360-smart-automatic-rolling-pet-ball' = 'Automatic Rolling Pet Ball Toy'
  'pet-dog-rubber-ball-toys-for-dogs-resistance-to-bite-dog-chew-toys-puppy-pets-dogs-training-products' = 'Rubber Ball Toy for Dogs'
  'dog-toy-pet-supplies-food-dropping-ball-dog-chewing-bite-resistant-teether-ball' = 'Treat-Dispensing Dog Chew Ball'
  'dog-snail-snuffle-toys-birthday-squeaky-pet-toys-brain-games-treat-dispensing-for-foraging-instinct-training-enrichment-hide-and-sniff-plush-toys-for-boredom' = 'Snail Snuffle & Treat-Dispensing Dog Toy'
  'pet-toy-donkey-shape-corduroy-chew-toy-for-dogs-puppy-squeaker-squeaky-plush-bone-molar-dog-toy-pet-training-dog' = 'Corduroy Donkey Squeaky Dog Toy'
  'the-new-dog-toothbrush-dog-molar-teeth-cleaning-stick-leaking-food-device-bite-resistant-dog-toy' = 'Dog Dental Chew Stick & Treat Toy'
  'pet-photo-props-toy-pet-photo-selfie-artifact-funny-dog-camera-phone-clip-tennis-selfie-clip' = 'Tennis Ball Phone Clip for Pet Photos'
  'silicone-flying-saucer-funny-pets-dog-cat-toy-dog-game-flying-discs-resistant-chew-puppy-training-interactive-pet-supplies' = 'Silicone Flying Disc Pet Toy'
  'pet-supplies-dog-toys-rubber-sounding-rugby-wear-resistant-bite-resistant-sounding-dog-ball' = 'Squeaky Rugby Ball Dog Toy'
  'interactive-dog-football-toy-soccer-ball-inflated-training-toy-for-dogs-outdoor-border-collie-balls-for-large-dogs-pet-supplies' = 'Inflatable Dog Soccer Ball'
  'dog-sniffing-mat-dog-puzzle-toy-pet-snack-feeding-mat-boring-interactive-game-training-blanket-snuffle-feeding-training-mat' = 'Dog Snuffle & Treat-Feeding Mat'
  'dog-toys-silicon-suction-cup-tug-interactive-dog-ball-toy-for-pet-chew-bite-tooth-cleaning-toothbrush-feeding-pet-supplies' = 'Suction-Cup Tug & Treat Dog Toy'
  'pets-spray-hair-comb-pet-hair-remover-cleaning-brush-cats-grooming-dog-accessories-tools-dematting-water-mist-humidifier-comb-pet-supplies' = 'Spray Grooming Comb for Dogs & Cats'
  'pet-hair-remover-mitt-pet-hair-remover-gloves-deshedding-brush-glove-for-dog-cat-rabbit-with-long-short-curly-hair' = 'Double-Sided Pet Hair Removal Glove'
  'pet-dog-cat-pencil-sharpener-electric-nail-clippers-cleaning-nail-clippers' = 'Electric Pet Nail Grooming Tool'
  'puppy-teething-chew-toys-up-to-dog-dental-chew-toys-for-gentle-chewers-promotes-dental-health-reduces-teething-discomfort-boredom-freshen-breath-made-rubber' = 'Rubber Puppy Teething Chew Toy'
  'dog-probiotics-digestive-enzymes-pumpkin-fiber-chews-for-gut-health-constipation-upset-stomach-relief-gas-stool-support-chicken-flavor-soft-chews-90-count' = '90-Count Pumpkin Fiber Dog Chews'
  'dog-water-cup-drinking-food-garbage-bag-three-in-one-portable-small-multi-functional-pet-cups-pets-supplies' = '3-in-1 Portable Dog Water Cup'
  'pet-car-matdog-car-matdog-mat-rear-row-single-seat-foldable-double-layer-dog-car-mat' = 'Foldable Double-Layer Dog Car Seat Mat'
  'pet-water-bottle-feeder-bowl-garbage-bag-storage-portable-pet-outdoor-travel-3-in-1-dog-water-bottle' = '3-in-1 Travel Dog Water Bottle'
  'portable-dog-water-bottle-food-and-water-container-for-pet-pets-feeder-bowl-outdoor-travel-drinking-bowls-water-dispenser' = 'Portable Dog Water Bottle & Feeder Bowl'
  'portable-foldable-car-waterproof-and-hard-wearing-pet-cage-waterproof-thickened-dog-mat-car-pet-mat' = 'Foldable Waterproof Dog Car & Crate Mat'
  'creative-portable-outdoor-pet-stainless-steel-water-cup-small-dog-water-bottle-convenient-dog-drink-dispenser-puppy-travel-portable-water-bowl-pet-products' = 'Stainless Steel Portable Dog Water Bottle'
  'led-light-pet-waste-bag-dispenser-for-dogs-cats-dog-poop-scooper-bags-waste-bags-holder-dispensers-pet-clean-accessories' = 'LED Pet Waste-Bag Dispenser'
}

$aliases = @()
$index = 0
foreach ($handle in $titles.Keys) {
  $aliases += "p$index`:productByHandle(handle:`"$handle`"){id handle}"
  $index++
}

$query = 'query{' + ($aliases -join ' ') + '}'
$raw = & shopify store execute --store $store --query $query --json
if ($LASTEXITCODE -ne 0) { throw 'Could not resolve product IDs.' }
$resolved = $raw | ConvertFrom-Json

$metafields = @()
$index = 0
foreach ($handle in $titles.Keys) {
  $alias = "p$index"
  $product = $resolved.$alias
  if (-not $product -or -not $product.id) { throw "Product not found: $handle" }
  $metafields += [ordered]@{
    ownerId = $product.id
    namespace = 'custom'
    key = 'display_title'
    type = 'single_line_text_field'
    value = $titles[$handle]
  }
  $index++
}

$mutation = 'mutation($metafields:[MetafieldsSetInput!]!){metafieldsSet(metafields:$metafields){metafields{id key value} userErrors{field message code}}}'
$written = 0
for ($offset = 0; $offset -lt $metafields.Count; $offset += 25) {
  $last = [Math]::Min($offset + 24, $metafields.Count - 1)
  $batch = @($metafields[$offset..$last])
  $variables = @{ metafields = $batch } | ConvertTo-Json -Depth 8 -Compress
  $responseRaw = & shopify store execute --store $store --query $mutation --variables $variables --allow-mutations --json
  if ($LASTEXITCODE -ne 0) { throw "Metafield batch failed at offset $offset." }
  $response = $responseRaw | ConvertFrom-Json
  if ($response.metafieldsSet.userErrors.Count -gt 0) {
    throw ($response.metafieldsSet.userErrors | ConvertTo-Json -Depth 6)
  }
  $written += $response.metafieldsSet.metafields.Count
}

Write-Output "Updated $written BarkPulse display titles."
