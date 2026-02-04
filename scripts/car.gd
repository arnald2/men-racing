extends CharacterBody2D

# Car physics properties
@export var base_acceleration = 300.0
@export var max_speed = 400.0
@export var friction = 0.98
@export var drag = 0.99

# Rocket boost properties
@export var rocket_boost_power = 800.0
@export var rocket_fuel = 100.0
@export var max_rocket_fuel = 100.0
@export var rocket_fuel_consumption = 30.0
@export var rocket_recharge_rate = 15.0

# Overheat system
@export var heat_buildup_rate = 50.0  # How fast it heats up when boosting (2 seconds to overheat!)
@export var cooling_rate = 12.0  # How fast it cools down when not boosting
@export var max_temperature = 100.0
@export var danger_temperature = 60.0  # When to show warning

# Player number (1 or 2)
@export var player_num = 1
@export var is_ai_controlled = false

var is_boosting = false
var has_finished = false
var has_exploded = false
var race_started = false
var temperature = 0.0

# AI control variables
var ai_accelerate = false
var ai_boost = false

@onready var rocket_particles_left = $RocketParticlesLeft if has_node("RocketParticlesLeft") else null
@onready var rocket_particles_right = $RocketParticlesRight if has_node("RocketParticlesRight") else null

func _physics_process(delta):
	if has_finished or has_exploded or not race_started:
		return

	# Get input based on player number or AI
	var is_accelerating = false
	var wants_boost = false

	if is_ai_controlled:
		# Use AI control variables
		is_accelerating = ai_accelerate
		wants_boost = ai_boost
	else:
		# Use keyboard input
		var accelerate_action = "accelerate_p1" if player_num == 1 else "accelerate_p2"
		var boost_action = "boost_p1" if player_num == 1 else "boost_p2"
		is_accelerating = Input.is_action_pressed(accelerate_action)
		wants_boost = Input.is_action_pressed(boost_action)

	# Handle rocket boost
	is_boosting = false
	if wants_boost and rocket_fuel > 0:
		is_boosting = true
		rocket_fuel -= rocket_fuel_consumption * delta
		rocket_fuel = max(0, rocket_fuel)
	else:
		# Recharge fuel when not boosting
		rocket_fuel += rocket_recharge_rate * delta
		rocket_fuel = min(max_rocket_fuel, rocket_fuel)

	# Handle temperature/overheat system
	if is_boosting:
		# Heat up when boosting
		temperature += heat_buildup_rate * delta
		temperature = min(max_temperature, temperature)
	else:
		# Cool down when not boosting
		temperature -= cooling_rate * delta
		temperature = max(0, temperature)

	# Check for explosion (overheat)
	if temperature >= max_temperature:
		_explode()
		return

	# Apply acceleration (always moving up in drag race)
	var acceleration_amount = 0.0
	if is_accelerating:
		acceleration_amount = base_acceleration

	# Add rocket boost
	if is_boosting:
		acceleration_amount += rocket_boost_power

	# Update velocity (only vertical movement)
	velocity.y -= acceleration_amount * delta

	# Apply friction and drag
	velocity *= friction
	velocity *= drag

	# Limit speed
	if velocity.length() > max_speed:
		velocity = velocity.normalized() * max_speed

	# Update rocket particles
	if rocket_particles_left:
		rocket_particles_left.emitting = is_boosting
	if rocket_particles_right:
		rocket_particles_right.emitting = is_boosting

	# Move the car
	move_and_slide()

func get_speed():
	return velocity.length()

func get_rocket_fuel_percent():
	return (rocket_fuel / max_rocket_fuel) * 100.0

func get_temperature_percent():
	return (temperature / max_temperature) * 100.0

func is_overheating():
	return temperature >= danger_temperature

func finish_race():
	has_finished = true
	velocity = Vector2.ZERO

func _explode():
	has_exploded = true
	velocity = Vector2.ZERO

	# MASSIVE EXPLOSION with particles!
	if rocket_particles_left:
		rocket_particles_left.emitting = true
		rocket_particles_left.amount = 200  # WAY MORE PARTICLES!
		rocket_particles_left.explosiveness = 1.0
		rocket_particles_left.speed_scale = 8.0
		rocket_particles_left.lifetime = 1.5
		rocket_particles_left.spread = 180.0  # Explode in all directions!
		rocket_particles_left.initial_velocity_min = 200.0
		rocket_particles_left.initial_velocity_max = 500.0
		rocket_particles_left.scale_amount_min = 4.0
		rocket_particles_left.scale_amount_max = 10.0
		rocket_particles_left.color = Color(1, 0.3, 0, 1)  # Bright orange/red

	if rocket_particles_right:
		rocket_particles_right.emitting = true
		rocket_particles_right.amount = 200  # WAY MORE PARTICLES!
		rocket_particles_right.explosiveness = 1.0
		rocket_particles_right.speed_scale = 8.0
		rocket_particles_right.lifetime = 1.5
		rocket_particles_right.spread = 180.0  # Explode in all directions!
		rocket_particles_right.initial_velocity_min = 200.0
		rocket_particles_right.initial_velocity_max = 500.0
		rocket_particles_right.scale_amount_min = 4.0
		rocket_particles_right.scale_amount_max = 10.0
		rocket_particles_right.color = Color(1, 0.3, 0, 1)  # Bright orange/red

	# Hide the car body
	if has_node("Body"):
		$Body.visible = false
	if has_node("Windshield"):
		$Windshield.visible = false
	if has_node("Spoiler"):
		$Spoiler.visible = false

	# Notify main scene for epic message
	get_tree().call_group("main", "_on_car_exploded", player_num)
