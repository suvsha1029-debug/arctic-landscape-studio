#![no_std]
use core::panic::PanicInfo;
#[panic_handler]
fn panic(_: &PanicInfo) -> ! { core::arch::wasm32::unreachable() }

// The caller supplies a 193 by 193 f32 grid in the imported Wasm memory.
#[no_mangle]
pub unsafe extern "C" fn brush(field: *mut f32, x: f32, z: f32, radius: f32, strength: f32, mode: i32) {
    let index = |p: f32| ((p + 128.0) * 0.75).clamp(0.0, 192.0) as usize;
    for j in index(z-radius)..=index(z+radius) {
        for i in index(x-radius)..=index(x+radius) {
            let dx = 256.0 * ((i as f32)/192.0 - 0.5) - x;
            let dz = 256.0 * ((j as f32)/192.0 - 0.5) - z;
            let q = 1.0 - (dx*dx + dz*dz)/(radius*radius);
            if q <= 0.0 {continue}
            let h = &mut *field.add(j*193+i);
            let w = q*q*strength;
            match mode {
                0 => *h += w,
                1 => *h -= w,
                2 => *h += (2.0-*h)*(w*0.28).clamp(0.0,1.0),
                3 if *h > -4.0 => *h += (-4.0-*h)*(w*0.56).clamp(0.0,1.0),
                _ => {}
            }
            *h=h.clamp(-20.0,70.0);
        }
    }
}
