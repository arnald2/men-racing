extends Node2D

@onready var car1 = $Car1
@onready var car2 = $Car2
@onready var finish_line = $Track/FinishLine

@onready var car1_speed_label = $UI/Car1Panel/VBoxContainer/SpeedLabel
@onready var car1_fuel_bar = $UI/Car1Panel/VBoxContainer/FuelBar
@onready var car1_temp_bar = $UI/Car1Panel/VBoxContainer/TempBar
@onready var car2_speed_label = $UI/Car2Panel/VBoxContainer/SpeedLabel
@onready var car2_fuel_bar = $UI/Car2Panel/VBoxContainer/FuelBar
@onready var car2_temp_bar = $UI/Car2Panel/VBoxContainer/TempBar
@onready var result_label = $UI/ResultLabel
@onready var countdown_label = $UI/CountdownLabel

var race_finished = false
var race_started = false
var winner = ""
var countdown_time = 3.0
var countdown_timer = 0.0

func _ready():
	# Add to "main" group so cars can notify us of explosions
	add_to_group("main")

	finish_line.body_entered.connect(_on_finish_line_body_entered)
	result_label.visible = false

	# Start countdown
	countdown_label.visible = true
	countdown_timer = countdown_time

func _process(delta):
	# Handle countdown
	if not race_started and not race_finished:
		countdown_timer -= delta

		if countdown_timer > 0:
			var count = int(ceil(countdown_timer))
			if count > 0:
				countdown_label.text = str(count)
			else:
				countdown_label.text = "GO!"
		else:
			# Start the race!
			race_started = true
			countdown_label.visible = false
			if car1:
				car1.race_started = true
			if car2:
				car2.race_started = true
		return

	if race_finished:
		return

	# Update car 1 UI
	if car1:
		var speed1 = car1.get_speed()
		car1_speed_label.text = "Speed: %d" % speed1
		car1_fuel_bar.value = car1.get_rocket_fuel_percent()
		car1_temp_bar.value = car1.get_temperature_percent()

		# Change temp bar color when overheating
		if car1.is_overheating():
			car1_temp_bar.modulate = Color(1, 0, 0)  # Red
		else:
			car1_temp_bar.modulate = Color(1, 1, 1)  # White

	# Update car 2 UI
	if car2:
		var speed2 = car2.get_speed()
		car2_speed_label.text = "Speed: %d" % speed2
		car2_fuel_bar.value = car2.get_rocket_fuel_percent()
		car2_temp_bar.value = car2.get_temperature_percent()

		# Change temp bar color when overheating
		if car2.is_overheating():
			car2_temp_bar.modulate = Color(1, 0, 0)  # Red
		else:
			car2_temp_bar.modulate = Color(1, 1, 1)  # White

func _on_finish_line_body_entered(body):
	if race_finished:
		return

	if body == car1:
		winner = "YOU WIN!"
		_end_race()
	elif body == car2:
		winner = "COMPUTER WINS!"
		_end_race()

func _end_race():
	race_finished = true
	result_label.text = winner
	result_label.visible = true

	if car1:
		car1.finish_race()
	if car2:
		car2.finish_race()

func _on_car_exploded(player_number):
	if race_finished:
		return

	# EPIC CARTOON EXPLOSION MESSAGES!
	var explosion_messages = [
		"💥 KABOOM! 💥",
		"🔥 TOO HOT TO HANDLE! 🔥",
		"💣 CRITICAL MELTDOWN! 💣",
		"⚡ OVERHEATED! ⚡",
		"🌋 ENGINE FAILURE! 🌋",
		"💀 THERMAL CATASTROPHE! 💀"
	]

	var player_insults = [
		"Should've read the manual!",
		"That boost button isn't a toy!",
		"Did you forget about COOLING?!",
		"Even my grandma manages heat better!",
		"Congratulations, you're now a firework!",
		"Physics called... they're not impressed!",
		"Maybe try being LESS explosive next time?",
		"Your insurance won't cover THAT!",
		"That's ONE way to lose a race!",
		"Temperature management: FAILED!"
	]

	var ai_taunts = [
		"The AI knew when to chill!",
		"Computers don't panic!",
		"Binary beats hot-headed humans!",
		"The AI plays it COOL!",
		"Machines > Overheated meatbags!",
		"AI wins by NOT exploding!"
	]

	# Random explosion message + insult/taunt
	var explosion_msg = explosion_messages[randi() % explosion_messages.size()]

	if player_number == 1:
		# Player exploded - use insult
		var insult = player_insults[randi() % player_insults.size()]
		winner = explosion_msg + "\n\n" + insult + "\n\nCOMPUTER WINS!"
	else:
		# AI exploded - use taunt (but wait, that shouldn't happen often!)
		var taunt = "AI EXPLODED!\n\n💥 CRITICAL ERROR! 💥\n\nYOU WIN!"
		winner = taunt

	_end_race()
