extends Node

# AI Controller for racing car
# Makes the car race automatically with strategic boost usage

@export var aggression = 0.7  # How aggressive the AI is (0-1)
@export var boost_threshold_min = 60.0  # Min fuel to start boosting
@export var boost_threshold_max = 80.0  # Max fuel before forced boost
@export var reaction_time = 0.1  # How often AI makes decisions

var car: CharacterBody2D
var boost_timer = 0.0
var decision_timer = 0.0
var should_boost = false
var should_accelerate = true

func _ready():
	# Get reference to parent car
	car = get_parent() as CharacterBody2D

	# Randomize behavior slightly
	aggression += randf_range(-0.1, 0.1)
	aggression = clamp(aggression, 0.5, 1.0)

func _process(delta):
	if not car or car.has_finished:
		return

	decision_timer += delta

	# Make decisions at intervals (simulates human reaction time)
	if decision_timer >= reaction_time:
		decision_timer = 0.0
		_make_decision()

	# Execute actions
	_execute_actions()

func _make_decision():
	var fuel_percent = car.get_rocket_fuel_percent()
	var temp_percent = car.get_temperature_percent()
	var speed = car.get_speed()

	# Always try to accelerate
	should_accelerate = true

	# CRITICAL: Stop boosting if overheating (safety check)
	# With aggressive heat system, need to be VERY careful
	if temp_percent > 70.0:
		should_boost = false
		return  # Don't boost no matter what

	# Boost strategy based on fuel, temperature, and aggression
	# Much more conservative due to fast heat buildup
	if fuel_percent < 20.0:
		# Low fuel - save it for later
		should_boost = false
	elif temp_percent > 40.0:
		# Getting warm - stop boosting to cool down
		should_boost = false
	elif fuel_percent > boost_threshold_max and temp_percent < 25.0:
		# High fuel and very cool - use it before it's wasted
		should_boost = true
	elif fuel_percent > boost_threshold_min and temp_percent < 30.0:
		# Medium fuel and cool - boost based on aggression and some randomness
		var boost_chance = aggression * 0.5 + randf() * 0.3
		should_boost = boost_chance > 0.6  # Higher threshold to be more careful
	else:
		should_boost = false

	# Sometimes make mistakes (more human-like) - but not when warm
	if randf() < 0.03 and temp_percent < 35.0:  # Reduced mistake chance
		should_boost = not should_boost

func _execute_actions():
	if not car:
		return

	# Directly control the car's AI variables
	car.ai_accelerate = should_accelerate
	car.ai_boost = should_boost
