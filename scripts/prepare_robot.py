"""Prepare the supplied robot for the game using Blender in background mode."""
import bpy
import bmesh
import math
import argparse
import sys
from mathutils import Quaternion
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', default='ROBO_V1.glb')
parser.add_argument('--avatar-id', default='robot-v1')
parser.add_argument('--trim-side-artifacts', type=float, help='Remove isolated side artifacts beyond this source-space X distance')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if Path(args.source).name != args.source or not args.source.lower().endswith('.glb'):
    parser.error('--source must name a GLB in assets/')
if not args.avatar_id or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in args.avatar_id):
    parser.error('--avatar-id must contain only lowercase letters, digits and hyphens')
if args.trim_side_artifacts is not None and args.trim_side_artifacts <= 0:
    parser.error('--trim-side-artifacts must be positive')
OUTPUT = ROOT / '.runtime' / args.avatar_id
OUTPUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'assets' / args.source))
mesh = next(obj for obj in bpy.context.scene.objects if obj.type == 'MESH')
mesh.name = 'RobotBody'
print('ROBOT_DIMENSIONS', tuple(mesh.dimensions), 'VERTICES', len(mesh.data.vertices), flush=True)

def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.world = bpy.data.worlds.new('RobotStudio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.45, .5, .6, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .5
for name, location, energy, size in [
    ('Key', (-1.5, -2, 2), 180, 2),
    ('Fill', (2, -1, 1), 100, 2),
    ('Rim', (0, 1, 2), 200, 1.5),
]:
    light = bpy.data.lights.new(name, 'AREA')
    light.energy = energy
    light.shape = 'DISK'
    light.size = size
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = location
    point_at(obj, (0, 0, .05))
camera_data = bpy.data.cameras.new('RobotCamera')
camera = bpy.data.objects.new('RobotCamera', camera_data)
scene.collection.objects.link(camera)
camera.location = (1.0, -3, 1.0)
point_at(camera, (0, 0, .03))
camera_data.type = 'ORTHO'
camera_data.ortho_scale = 1.12
scene.camera = camera
scene.render.filepath = str(OUTPUT / 'source-preview.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / 'robot-source.blend'))

# Reduce geometry before binding the supplied single-mesh character.
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if args.trim_side_artifacts is not None:
    geometry = bmesh.new()
    geometry.from_mesh(mesh.data)
    artifacts = [vertex for vertex in geometry.verts if abs(vertex.co.x) > args.trim_side_artifacts]
    print('SIDE_ARTIFACT_VERTICES_REMOVED', len(artifacts), flush=True)
    bmesh.ops.delete(geometry, geom=artifacts, context='VERTS')
    geometry.to_mesh(mesh.data)
    geometry.free()
    mesh.data.update()
decimate = mesh.modifiers.new('GameGeometry', 'DECIMATE')
decimate.ratio = min(1, 32000 / max(1, len(mesh.data.polygons)))
bpy.ops.object.modifier_apply(modifier=decimate.name)
minimum = Vector((min(v.co.x for v in mesh.data.vertices), min(v.co.y for v in mesh.data.vertices), min(v.co.z for v in mesh.data.vertices)))
maximum = Vector((max(v.co.x for v in mesh.data.vertices), max(v.co.y for v in mesh.data.vertices), max(v.co.z for v in mesh.data.vertices)))
scale = 2 / (maximum.z - minimum.z)
center = (minimum + maximum) / 2
for vertex in mesh.data.vertices:
    vertex.co = Vector(((vertex.co.x-center.x)*scale, (vertex.co.y-center.y)*scale, (vertex.co.z-minimum.z)*scale))
for image in bpy.data.images:
    if image.size[0] and image.size[1]:
        factor = min(1, 1024 / max(image.size))
        image.scale(max(1, round(image.size[0]*factor)), max(1, round(image.size[1]*factor)))

armature_data = bpy.data.armatures.new('RobotSkeleton')
rig = bpy.data.objects.new('RobotRig', armature_data)
scene.collection.objects.link(rig)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')

def bone(name, head, tail, parent=None):
    item = armature_data.edit_bones.new(name)
    item.head, item.tail = head, tail
    if parent:
        item.parent = armature_data.edit_bones[parent]
    return item

bone('root', (0, 0, 0), (0, 0, .25))
bone('hips', (0, 0, .9), (0, 0, 1.1), 'root')
bone('spine', (0, 0, 1.1), (0, 0, 1.55), 'hips')
bone('head', (0, 0, 1.65), (0, 0, 1.98), 'spine')
for side, sign in [('L', 1), ('R', -1)]:
    bone('arm.'+side, (.23*sign, 0, 1.55), (.51*sign, 0, 1.55), 'spine')
    bone('forearm.'+side, (.51*sign, 0, 1.55), (.71*sign, 0, 1.55), 'arm.'+side)
    bone('hand.'+side, (.71*sign, 0, 1.55), (.84*sign, 0, 1.55), 'forearm.'+side)
    bone('thigh.'+side, (.16*sign, 0, .98), (.18*sign, 0, .53), 'hips')
    bone('shin.'+side, (.18*sign, 0, .53), (.17*sign, 0, .13), 'thigh.'+side)
    bone('foot.'+side, (.17*sign, 0, .13), (.17*sign, -.16, .06), 'shin.'+side)
bpy.ops.object.mode_set(mode='OBJECT')
groups = {name: mesh.vertex_groups.new(name=name) for name in armature_data.bones.keys()}

def blend(a, b, factor):
    factor = max(0, min(1, factor))
    return {a: 1-factor, b: factor}

for vertex in mesh.data.vertices:
    x, y, z = vertex.co
    side = 'L' if x >= 0 else 'R'
    ax = abs(x)
    if z > 1.3 and ax > .255:
        if ax < .35:
            weights = blend('spine', 'arm.'+side, (ax-.255)/.095)
        elif ax < .56:
            weights = blend('arm.'+side, 'forearm.'+side, (ax-.46)/.1)
        else:
            weights = blend('forearm.'+side, 'hand.'+side, (ax-.66)/.1)
    elif z > 1.57:
        weights = blend('spine', 'head', (z-1.57)/.12)
    elif z > 1.02:
        weights = blend('hips', 'spine', (z-1.02)/.18)
    elif z > .84:
        weights = blend('thigh.'+side, 'hips', (z-.84)/.18)
    elif z > .22:
        weights = blend('shin.'+side, 'thigh.'+side, (z-.46)/.14)
    else:
        weights = blend('foot.'+side, 'shin.'+side, (z-.12)/.1)
    for name, weight in weights.items():
        if weight > 0:
            groups[name].add([vertex.index], weight, 'REPLACE')
modifier = mesh.modifiers.new('RobotMotion', 'ARMATURE')
modifier.object = rig
mesh.parent = rig
scene.render.fps = 24

def rotate(name, axis, angle):
    pose = rig.pose.bones[name]
    local_axis = pose.bone.matrix_local.to_3x3().inverted() @ Vector(axis)
    pose.rotation_quaternion = Quaternion(local_axis, angle)

def pose_at(kind, phase):
    moving = kind != 'idle'
    running = kind == 'run'
    for pose in rig.pose.bones:
        pose.rotation_mode = 'QUATERNION'
        pose.rotation_quaternion = Quaternion()
        pose.location = (0, 0, 0)
    rig.pose.bones['root'].location.z = (abs(math.sin(phase)) * (.065 if running else .025)) if moving else math.sin(phase)*.012
    rotate('spine', (1, 0, 0), .1 if running else math.sin(phase)*.015)
    rotate('head', (0, 0, 1), math.sin(phase)*(.025 if moving else .015))
    for side, sign in [('L', 1), ('R', -1)]:
        swing = math.sin(phase + (0 if sign == 1 else math.pi))
        rotate('thigh.'+side, (1, 0, 0), swing*(.7 if running else .4) if moving else 0)
        rotate('shin.'+side, (1, 0, 0), max(0, swing)*(.9 if running else .5) if moving else .025)
        rotate('foot.'+side, (1, 0, 0), -max(0, -swing)*.15 if moving else 0)
        arm = rig.pose.bones['arm.'+side]
        rest = arm.bone.matrix_local.to_quaternion()
        rotation = Quaternion((1, 0, 0), -swing*(.65 if running else .3) if moving else math.sin(phase)*.02) @ Quaternion((0, 1, 0), sign*1.32)
        arm.rotation_quaternion = rest.inverted() @ rotation @ rest
        rotate('forearm.'+side, (0, 1, 0), sign*(.17 if running else .08))

for kind, frames in [('idle', 49), ('walk', 25), ('run', 17)]:
    action = bpy.data.actions.new(kind)
    rig.animation_data_create()
    rig.animation_data.action = action
    for frame in range(1, frames+1):
        pose_at(kind, (frame-1)/(frames-1)*math.tau)
        for pose in rig.pose.bones:
            pose.keyframe_insert(data_path='rotation_quaternion', frame=frame, group=pose.name)
            pose.keyframe_insert(data_path='location', frame=frame, group=pose.name)
    for curve in action.fcurves:
        for point in curve.keyframe_points:
            point.interpolation = 'LINEAR'
    action.use_fake_user = True
rig.animation_data.action = bpy.data.actions['idle']
scene.frame_set(1)

# Render the actual optimized character in its relaxed idle pose.
for obj in scene.objects:
    if obj.type == 'LIGHT':
        obj.location *= scale
        obj.location.z += -minimum.z*scale
        obj.data.energy *= scale*scale
        obj.data.size *= scale
        point_at(obj, (0, 0, 1))
camera.location = (2.2, -6, 2.8)
point_at(camera, (0, 0, 1))
camera_data.ortho_scale = 2.32
target = ROOT / 'public' / 'assets' / 'avatars'
scene.render.filepath = str(target / (args.avatar_id+'.png'))
bpy.ops.render.render(write_still=True)
for kind in ['walk', 'run']:
    rig.animation_data.action = bpy.data.actions[kind]
    scene.frame_set(5)
    scene.render.filepath = str(OUTPUT / (kind+'-preview.png'))
    bpy.ops.render.render(write_still=True)
rig.animation_data.action = bpy.data.actions['idle']
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
rig.select_set(True)
options = dict(filepath=str(target / (args.avatar_id+'.glb')), export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='ACTIONS', export_image_format='JPEG', export_yup=True)
properties = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_jpeg_quality' in properties:
    options['export_jpeg_quality'] = 85
bpy.ops.export_scene.gltf(**options)
print('ROBOT_READY', args.avatar_id, 'triangles', sum(len(face.vertices)-2 for face in mesh.data.polygons), 'bytes', (target / (args.avatar_id+'.glb')).stat().st_size, flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / 'robot-animated.blend'))
